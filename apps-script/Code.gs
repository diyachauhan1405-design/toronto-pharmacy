/**
 * Renew Toronto Pharmacy — Google Apps Script integration layer.
 *
 * Deployed as a Web App ("Execute as: Me", "Who has access: Anyone").
 * It is the ONLY component with access to the pharmacy's Google Sheet and
 * Calendar; no credentials are ever shipped to the browser.
 *
 *   GET  ?action=config                              -> booking window
 *   GET  ?action=availability&serviceId=&date=       -> slots for a Toronto date
 *   POST {action:"submit", ...}  (Content-Type text/plain) -> store + book
 *
 * Guarantees (requirements §6.3–6.6, §7.4):
 *   - One shared appointment capacity across ALL services.
 *   - Overlap check uses full duration (+ buffer), not just start times.
 *   - Check-and-reserve happens inside LockService, so two simultaneous
 *     requests can never both reserve overlapping time.
 *   - Opaque Google Calendar events (incl. all-day) block slots; "Free"
 *     (transparent) events do not.
 *   - A booking is only reported as confirmed after BOTH the Sheet row and
 *     the Calendar event exist. Partial failures stay "Pending" (slot held)
 *     until reconcilePending() confirms or releases them.
 *   - Idempotency keys stop double-clicks/retries creating duplicates.
 *
 * See docs/GOOGLE_SETUP.md for deployment and docs/OPERATIONS.md for staff use.
 */

var TZ = 'America/Toronto';

var SHEETS = {
  SUBMISSIONS: 'Patient Submissions',
  RESPONSES: 'Questionnaire Responses',
  BOOKINGS: 'Appointment Bookings',
  SERVICES: 'Services',
  SETTINGS: 'Settings',
  BLOCKED: 'Blocked Dates',
  LOGS: 'System Logs',
};

var HEADERS = {};
HEADERS[SHEETS.SUBMISSIONS] = [
  'Submission ID', 'Submission Date', 'Submission Time', 'Patient Name', 'First Name', 'Last Name',
  'Phone Number', 'Email Address', 'Date of Birth', 'Health Card', 'Service ID', 'Selected Service',
  'Sub-service', 'Questionnaire Version', 'Appointment Required', 'Appointment Date', 'Appointment Time',
  'Booking ID', 'Consent Status', 'Consent Text', 'Submission Status', 'Idempotency Key',
];
HEADERS[SHEETS.RESPONSES] = [
  'Submission ID', 'Patient Name', 'Service ID', 'Service Name', 'Questionnaire Version', 'Question ID',
  'Question', 'Answer', 'Submission Date', 'Submission Time',
];
HEADERS[SHEETS.BOOKINGS] = [
  'Booking ID', 'Submission ID', 'Patient Name', 'Service Name', 'Appointment Date', 'Start Time',
  'End Time', 'Time Zone', 'Booking Status', 'Calendar Event ID', 'Created At', 'Updated At', 'Service ID',
];
HEADERS[SHEETS.SERVICES] = [
  'Service ID', 'Service Name', 'Service Status', 'Appointment Required', 'Appointment Duration (min)',
  'Buffer Duration (min)', 'Questionnaire Version',
];
HEADERS[SHEETS.SETTINGS] = ['Key', 'Value', 'Notes'];
HEADERS[SHEETS.BLOCKED] = ['Date (YYYY-MM-DD)', 'Start (HH:mm, blank = all day)', 'End (HH:mm)', 'Reason'];
HEADERS[SHEETS.LOGS] = [
  'Log ID', 'Reference ID', 'Date and Time', 'Action', 'Integration Status', 'Error Code',
  'Calendar Sync Status', 'Resolution Status',
];

/** Booking statuses that hold a slot. */
var HOLDING = { Pending: true, Confirmed: true };

var SLOT_TAKEN_MSG =
  'The selected appointment slot is no longer available. Please select another available time slot to continue.';

/* ======================================================================= */
/* HTTP entry points                                                       */
/* ======================================================================= */

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.action === 'config') {
      var s = getSettings_();
      return json_({ ok: true, advanceDays: s.ADVANCE_DAYS, timeZone: TZ });
    }
    if (p.action === 'availability') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) return json_({ ok: false, message: 'Invalid date' });
      var svc = getService_(p.serviceId);
      if (!svc || !svc.active || !svc.appointmentRequired) return json_({ ok: false, message: 'Unknown service' });
      return json_({ ok: true, date: p.date, timeZone: TZ, slots: computeSlots_(svc, p.date, { useCache: true }) });
    }
    return json_({ ok: false, message: 'Unknown action' });
  } catch (err) {
    log_('', 'GET', 'Failed', String(err && err.name), '', '');
    return json_({ ok: false, message: 'Server error' });
  }
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, code: 'VALIDATION', message: 'Invalid request.' });
  }
  if (body.action !== 'submit') return json_({ ok: false, code: 'VALIDATION', message: 'Unknown action.' });
  try {
    return json_(handleSubmit_(body));
  } catch (err) {
    log_(body.idempotencyKey || '', 'SUBMIT', 'Failed', 'UNHANDLED:' + (err && err.name), '', 'Needs review');
    return json_({
      ok: false,
      code: 'SERVER',
      message: 'Something went wrong on our side. Please try again, or call the pharmacy.',
    });
  }
}

/* ======================================================================= */
/* Submission                                                              */
/* ======================================================================= */

function handleSubmit_(b) {
  // ---- anti-spam
  if (b.website) return { ok: false, code: 'VALIDATION', message: 'Invalid submission.' };

  // ---- validation (never trust the browser)
  var v = validate_(b);
  if (v) return { ok: false, code: 'VALIDATION', message: v };

  var svc = getService_(b.serviceId);
  if (!svc || !svc.active) return { ok: false, code: 'VALIDATION', message: 'This service is not currently available online.' };
  if (svc.appointmentRequired && !b.appointment) return { ok: false, code: 'VALIDATION', message: 'Please choose an appointment time.' };

  // ---- idempotency: a retried/double-clicked request returns the original result
  var idem = String(b.idempotencyKey || '').slice(0, 64);
  if (!/^[\w-]{8,64}$/.test(idem)) return { ok: false, code: 'VALIDATION', message: 'Invalid request.' };
  var cache = CacheService.getScriptCache();
  var cached = cache.get('idem:' + idem);
  if (cached) return JSON.parse(cached);
  var prior = findByIdempotency_(idem);
  if (prior) return prior;

  // ---- light rate-limit per email (prevents automated floods)
  var rlKey = 'rl:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b.patient.email.toLowerCase()));
  var count = Number(cache.get(rlKey) || 0);
  if (count >= 6) return { ok: false, code: 'VALIDATION', message: 'Too many requests. Please call the pharmacy.' };
  cache.put(rlKey, String(count + 1), 600);

  var now = new Date();
  var submissionId = newId_('S');
  var result;

  if (!svc.appointmentRequired) {
    writeSubmission_(submissionId, b, svc, now, null, 'Received', idem);
    writeResponses_(submissionId, b, svc, now);
    log_(submissionId, 'SUBMISSION_CREATED', 'Success', '', 'N/A', '');
    result = { ok: true, submissionId: submissionId };
    cache.put('idem:' + idem, JSON.stringify(result), 21600);
    return result;
  }

  // ---- appointment: check + reserve atomically
  var appt = b.appointment;
  var start = toInstant_(appt.date, appt.time);
  var end = new Date(start.getTime() + svc.duration * 60000);
  var bookingId = newId_('B');

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, code: 'SERVER', message: 'We are experiencing high demand. Please try again in a moment.' };
  }
  try {
    var slots = computeSlots_(svc, appt.date, { useCache: false });
    var ok = slots.some(function (s) { return s.time === appt.time && s.available; });
    if (!ok) {
      log_(bookingId, 'SLOT_CONFLICT', 'Failed', 'SLOT_UNAVAILABLE', 'N/A', 'User re-selecting');
      return { ok: false, code: 'SLOT_UNAVAILABLE', message: SLOT_TAKEN_MSG };
    }
    // Reserve: a Pending row immediately blocks this time for every service.
    appendRow_(SHEETS.BOOKINGS, [
      bookingId, submissionId, fullName_(b.patient), svc.name, appt.date, appt.time,
      fmt_(end, 'HH:mm'), TZ, 'Pending', '', stamp_(now), stamp_(now), svc.id,
    ]);
    writeSubmission_(submissionId, b, svc, now, { bookingId: bookingId, date: appt.date, time: appt.time }, 'Pending', idem);
    writeResponses_(submissionId, b, svc, now);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // ---- calendar event (outside the lock; the Pending row holds the slot)
  var eventId = null;
  for (var attempt = 0; attempt < 2 && !eventId; attempt++) {
    try {
      eventId = createEvent_(bookingId, svc, start, end);
    } catch (err) {
      Utilities.sleep(800);
    }
  }

  if (!eventId) {
    setBookingStatus_(bookingId, 'Failed', '');
    setSubmissionStatus_(submissionId, 'Booking failed');
    log_(bookingId, 'CALENDAR_CREATE', 'Failed', 'CALENDAR_ERROR', 'Failed', 'Slot released');
    return {
      ok: false,
      code: 'SERVER',
      message: 'We could not confirm your appointment right now. Your answers are saved on this page — please try again, or call the pharmacy.',
    };
  }

  try {
    setBookingStatus_(bookingId, 'Confirmed', eventId);
    setSubmissionStatus_(submissionId, 'Confirmed');
  } catch (err) {
    // Event exists but the Sheet update failed: stays Pending, reconcilePending() will confirm it.
    log_(bookingId, 'SHEET_UPDATE', 'Pending', 'SHEET_ERROR', 'Success', 'Awaiting reconciliation');
    return { ok: false, code: 'SERVER', message: 'Your booking is being finalised. Please call the pharmacy to confirm.' };
  }

  log_(bookingId, 'BOOKING_CONFIRMED', 'Success', '', 'Success', '');
  result = {
    ok: true,
    submissionId: submissionId,
    bookingId: bookingId,
    appointment: { date: appt.date, time: appt.time, endTime: fmt_(end, 'HH:mm') },
  };
  cache.put('idem:' + idem, JSON.stringify(result), 21600);
  return result;
}

function validate_(b) {
  var p = b.patient || {};
  if (!b.serviceId || typeof b.serviceId !== 'string') return 'Missing service.';
  if (!str_(p.firstName, 1, 80) || !str_(p.lastName, 1, 80)) return 'Please enter your name.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dob || '')) return 'Please enter a valid date of birth.';
  if (p.dob > fmt_(new Date(), 'yyyy-MM-dd') || p.dob < '1900-01-01') return 'Please enter a valid date of birth.';
  var digits = String(p.phone || '').replace(/\D/g, '');
  if (!(digits.length === 10 || (digits.length === 11 && digits.charAt(0) === '1'))) return 'Please enter a valid phone number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(p.email || '') || p.email.length > 120) return 'Please enter a valid email address.';
  if (p.healthCard && !/^\d{10}[A-Za-z]{0,2}$/.test(String(p.healthCard).replace(/[\s-]/g, ''))) return 'Invalid health card number.';
  if (!b.consent || b.consent.accepted !== true) return 'Consent is required.';
  if (!Array.isArray(b.answers) || b.answers.length > 100) return 'Invalid answers.';
  for (var i = 0; i < b.answers.length; i++) {
    var a = b.answers[i];
    if (!a || typeof a.questionId !== 'string' || String(a.answer || '').length > 2000) return 'Invalid answers.';
  }
  if (b.appointment) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.appointment.date || '') || !/^\d{2}:\d{2}$/.test(b.appointment.time || ''))
      return 'Invalid appointment time.';
  }
  return null;
}

/* ======================================================================= */
/* Availability                                                            */
/* ======================================================================= */

/**
 * Slots for a Toronto date. Every slot of length (duration) is checked against
 * ALL holding bookings (any service, +buffer), blocked dates/times and opaque
 * Calendar events.
 * @param {{excludeBookingId?: string, useCache?: boolean}} opts
 */
function computeSlots_(svc, date, opts) {
  opts = opts || {};
  var st = getSettings_();
  var today = fmt_(new Date(), 'yyyy-MM-dd');
  if (date < today || date > addDays_(today, st.ADVANCE_DAYS)) return [];

  var hours = st.HOURS[weekdayOf_(date)];
  if (!hours) return [];

  var blocked = blockedFor_(date);
  if (blocked.allDay) return [];

  var dayStart = toInstant_(date, '00:00');
  var dayEnd = toInstant_(addDays_(date, 1), '00:00');
  var busy = blocked.ranges
    .concat(bookingBusy_(date, opts.excludeBookingId))
    .concat(calendarBusy_(dayStart, dayEnd, opts.useCache, opts.excludeEventId));

  var earliest = Date.now() + st.MIN_NOTICE_MIN * 60000;
  var open = toMin_(hours[0]);
  var close = toMin_(hours[1]);
  var slots = [];
  for (var t = open; t + svc.duration <= close; t += st.SLOT_INTERVAL_MIN) {
    var hhmm = minToHHmm_(t);
    var s = toInstant_(date, hhmm).getTime();
    if (s < earliest) continue; // past / too-soon slots are hidden
    var e = s + svc.duration * 60000;
    var bs = s - svc.buffer * 60000;
    var be = e + svc.buffer * 60000;
    var free = !busy.some(function (r) { return bs < r[1] && be > r[0]; });
    slots.push({ time: hhmm, available: free });
  }
  return slots;
}

function bookingBusy_(date, excludeBookingId) {
  var rows = rows_(SHEETS.BOOKINGS);
  var services = getServicesMap_();
  var out = [];
  rows.forEach(function (r) {
    var d = asYmd_(r['Appointment Date']);
    if (d !== date || !HOLDING[r['Booking Status']] || r['Booking ID'] === excludeBookingId) return;
    var s = toInstant_(d, asHHmm_(r['Start Time'])).getTime();
    var e = toInstant_(d, asHHmm_(r['End Time'])).getTime();
    var buf = ((services[r['Service ID']] || {}).buffer || 0) * 60000;
    out.push([s - buf, e + buf]);
  });
  return out;
}

function calendarBusy_(from, to, useCache, excludeEventId) {
  var cal = getCalendar_();
  if (!cal) return [];
  var key = 'cal:' + from.getTime();
  var cache = CacheService.getScriptCache();
  if (useCache && !excludeEventId) {
    var hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  }
  var events = cal.getEvents(from, to);
  var out = [];
  events.forEach(function (ev) {
    if (excludeEventId && ev.getId() === excludeEventId) return;
    if (ev.getTransparency && ev.getTransparency() === CalendarApp.EventTransparency.TRANSPARENT) return;
    if (ev.getMyStatus && ev.getMyStatus() === CalendarApp.GuestStatus.NO) return;
    out.push([ev.getStartTime().getTime(), ev.getEndTime().getTime()]);
  });
  if (!excludeEventId) cache.put(key, JSON.stringify(out), 30);
  return out;
}

function blockedFor_(date) {
  var res = { allDay: false, ranges: [] };
  rows_(SHEETS.BLOCKED).forEach(function (r) {
    if (asYmd_(r['Date (YYYY-MM-DD)']) !== date) return;
    var s = asHHmm_(r['Start (HH:mm, blank = all day)']);
    var e = asHHmm_(r['End (HH:mm)']);
    if (!s || !e) res.allDay = true;
    else res.ranges.push([toInstant_(date, s).getTime(), toInstant_(date, e).getTime()]);
  });
  return res;
}

/* ======================================================================= */
/* Calendar                                                                */
/* ======================================================================= */

function getCalendar_() {
  var id = getSettings_().CALENDAR_ID;
  return id ? CalendarApp.getCalendarById(id) : CalendarApp.getDefaultCalendar();
}

/** Minimum-information event (patient details stay in the Sheet). */
function createEvent_(bookingId, svc, start, end) {
  var cal = getCalendar_();
  // Never create a second event for the same booking (retries / reconciliation).
  var existing = findEventByBooking_(bookingId, start, end);
  if (existing) return existing.getId();
  var ev = cal.createEvent('Appointment ' + bookingId + ' – ' + svc.name, start, end, {
    description: 'Booking reference: ' + bookingId + '\nPatient details: see the "Appointment Bookings" sheet.',
  });
  ev.setVisibility(CalendarApp.Visibility.PRIVATE);
  ev.setTransparency(CalendarApp.EventTransparency.OPAQUE);
  ev.setTag('bookingId', bookingId);
  return ev.getId();
}

function findEventByBooking_(bookingId, start, end) {
  var cal = getCalendar_();
  var evs = cal.getEvents(new Date(start.getTime() - 60000), new Date(end.getTime() + 60000));
  for (var i = 0; i < evs.length; i++) if (evs[i].getTag('bookingId') === bookingId) return evs[i];
  return null;
}

/* ======================================================================= */
/* Reconciliation (time-driven trigger, every 10 min)                     */
/* ======================================================================= */

function reconcilePending() {
  var st = getSettings_();
  var sh = sheet_(SHEETS.BOOKINGS);
  var data = sh.getDataRange().getValues();
  var h = indexOf_(data[0]);
  var cutoff = Date.now() - st.PENDING_TIMEOUT_MIN * 60000;
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    if (r[h['Booking Status']] !== 'Pending') continue;
    var created = parseStamp_(r[h['Created At']]).getTime();
    if (created > cutoff) continue;
    var id = r[h['Booking ID']];
    var d = asYmd_(r[h['Appointment Date']]);
    var start = toInstant_(d, asHHmm_(r[h['Start Time']]));
    var end = toInstant_(d, asHHmm_(r[h['End Time']]));
    var ev = findEventByBooking_(id, start, end);
    if (ev) {
      setBookingStatus_(id, 'Confirmed', ev.getId());
      setSubmissionStatus_(r[h['Submission ID']], 'Confirmed');
      log_(id, 'RECONCILE', 'Success', '', 'Success', 'Confirmed after retry');
    } else {
      setBookingStatus_(id, 'Released', '');
      setSubmissionStatus_(r[h['Submission ID']], 'Booking failed');
      log_(id, 'RECONCILE', 'Failed', 'NO_CALENDAR_EVENT', 'Failed', 'Slot released');
    }
  }
}

/* ======================================================================= */
/* Staff tools (Sheet menu)                                                */
/* ======================================================================= */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Pharmacy Tools')
    .addItem('Cancel selected booking', 'staffCancelSelected')
    .addItem('Reschedule selected booking…', 'staffRescheduleSelected')
    .addSeparator()
    .addItem('Run reconciliation now', 'reconcilePending')
    .addItem('Set up / repair workbook', 'setup')
    .addItem('Install background triggers', 'installTriggers')
    .addToUi();
}

function selectedBooking_() {
  var sh = SpreadsheetApp.getActiveSheet();
  var ui = SpreadsheetApp.getUi();
  if (sh.getName() !== SHEETS.BOOKINGS) {
    ui.alert('Select a row in the "' + SHEETS.BOOKINGS + '" sheet first.');
    return null;
  }
  var row = sh.getActiveRange().getRow();
  if (row < 2) { ui.alert('Select a booking row (not the header).'); return null; }
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var vals = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
  var h = indexOf_(head);
  return { row: row, h: h, v: vals };
}

function staffCancelSelected() {
  var sel = selectedBooking_();
  if (!sel) return;
  var ui = SpreadsheetApp.getUi();
  var id = sel.v[sel.h['Booking ID']];
  if (!HOLDING[sel.v[sel.h['Booking Status']]]) { ui.alert('Booking ' + id + ' is not active.'); return; }
  if (ui.alert('Cancel booking ' + id + '?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var evId = sel.v[sel.h['Calendar Event ID']];
    var sync = 'N/A';
    if (evId) {
      try { var ev = getCalendar_().getEventById(evId); if (ev) ev.deleteEvent(); sync = 'Success'; }
      catch (err) { sync = 'Failed'; }
    }
    setBookingStatus_(id, 'Cancelled', evId);
    setSubmissionStatus_(sel.v[sel.h['Submission ID']], 'Cancelled');
    log_(id, 'STAFF_CANCEL', sync === 'Failed' ? 'Pending' : 'Success', sync === 'Failed' ? 'CALENDAR_DELETE' : '', sync,
      sync === 'Failed' ? 'Delete calendar event manually' : '');
  } finally { lock.releaseLock(); }
  ui.alert('Booking ' + id + ' cancelled. The time is available again.');
}

function staffRescheduleSelected() {
  var sel = selectedBooking_();
  if (!sel) return;
  var ui = SpreadsheetApp.getUi();
  var id = sel.v[sel.h['Booking ID']];
  if (!HOLDING[sel.v[sel.h['Booking Status']]]) { ui.alert('Booking ' + id + ' is not active.'); return; }
  var resp = ui.prompt('Reschedule ' + id, 'New date and time (Toronto), e.g. 2026-12-18 14:30', ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var m = resp.getResponseText().trim().match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
  if (!m) { ui.alert('Please use the format YYYY-MM-DD HH:mm'); return; }
  var svc = getService_(sel.v[sel.h['Service ID']]);
  if (!svc) { ui.alert('Unknown service on this booking.'); return; }
  var evId = sel.v[sel.h['Calendar Event ID']];

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var slots = computeSlots_(svc, m[1], { useCache: false, excludeBookingId: id, excludeEventId: evId });
    if (!slots.some(function (s) { return s.time === m[2] && s.available; })) {
      ui.alert('That time is not available (outside hours, blocked, or overlapping another appointment).');
      return;
    }
    var start = toInstant_(m[1], m[2]);
    var end = new Date(start.getTime() + svc.duration * 60000);
    var ev = evId ? getCalendar_().getEventById(evId) : null;
    if (ev) ev.setTime(start, end);
    else evId = createEvent_(id, svc, start, end);
    var sh = sel.row;
    var bs = sheet_(SHEETS.BOOKINGS);
    bs.getRange(sh, sel.h['Appointment Date'] + 1).setValue(m[1]);
    bs.getRange(sh, sel.h['Start Time'] + 1).setValue(m[2]);
    bs.getRange(sh, sel.h['End Time'] + 1).setValue(fmt_(end, 'HH:mm'));
    setBookingStatus_(id, 'Confirmed', evId);
    updateSubmissionAppt_(sel.v[sel.h['Submission ID']], m[1], m[2]);
    log_(id, 'STAFF_RESCHEDULE', 'Success', '', 'Success', '');
  } finally { lock.releaseLock(); }
  ui.alert('Booking ' + id + ' moved to ' + m[1] + ' ' + m[2] + '.');
}

/* ======================================================================= */
/* Setup                                                                   */
/* ======================================================================= */

/** Creates/repairs all tabs, headers, filters, frozen rows and seed config. Safe to re-run. */
function setup() {
  var ss = ss_();
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var hdr = HEADERS[name];
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold').setBackground('#1e5a52').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    if (!sh.getFilter() && sh.getMaxRows() > 1) sh.getRange(1, 1, sh.getMaxRows(), hdr.length).createFilter();
    // Keep phone numbers, dates, times and IDs as plain text.
    sh.getRange(2, 1, sh.getMaxRows() - 1, hdr.length).setNumberFormat('@');
  });

  var settings = sheet_(SHEETS.SETTINGS);
  if (settings.getLastRow() < 2) {
    settings.getRange(2, 1, 13, 3).setValues([
      ['CALENDAR_ID', '', 'Calendar ID from Google Calendar > Settings > Integrate calendar. Blank = default calendar.'],
      ['SLOT_INTERVAL_MIN', '15', 'Minutes between displayed slot start times'],
      ['ADVANCE_DAYS', '30', 'How many days ahead patients can book'],
      ['MIN_NOTICE_MIN', '60', 'Minimum notice before an appointment (minutes)'],
      ['PENDING_TIMEOUT_MIN', '10', 'Minutes before an unconfirmed booking is reconciled'],
      ['HOURS_MON', '09:00-18:00', 'Bookable hours, or "closed"'],
      ['HOURS_TUE', '09:00-18:00', ''],
      ['HOURS_WED', '09:00-18:00', ''],
      ['HOURS_THU', '09:00-18:00', ''],
      ['HOURS_FRI', '09:00-18:00', ''],
      ['HOURS_SAT', '10:00-16:00', ''],
      ['HOURS_SUN', 'closed', ''],
      ['NOTE', 'CONFIRM all values with the pharmacy', 'Requirements §15'],
    ]);
  }

  var services = sheet_(SHEETS.SERVICES);
  if (services.getLastRow() < 2) {
    // IDs must match src/config/services.ts
    services.getRange(2, 1, 7, 7).setValues([
      ['rx-refill', 'Prescription Refill', 'Active', 'No', '', '', '1.0'],
      ['rx-transfer', 'Prescription Transfer', 'Active', 'No', '', '', '1.0'],
      ['med-pickup', 'Medication Pickup', 'Active', 'No', '', '', '1.0'],
      ['flu-shot', 'Flu Shot', 'Active', 'Yes', '15', '0', '1.0'],
      ['covid-vaccine', 'COVID-19 Vaccine', 'Active', 'Yes', '15', '0', '1.0'],
      ['minor-ailments', 'Minor Ailments', 'Active', 'Yes', '15', '0', '1.0'],
      ['consultation', 'Pharmacist Consultation', 'Active', 'Yes', '30', '0', '1.0'],
    ]);
  }

  // Warn before anyone edits system-generated IDs (requirements §5.2).
  [[SHEETS.SUBMISSIONS, 1], [SHEETS.BOOKINGS, 1], [SHEETS.BOOKINGS, 10], [SHEETS.RESPONSES, 1], [SHEETS.LOGS, 1]].forEach(function (x) {
    var sh = sheet_(x[0]);
    var already = sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (p) {
      return p.getRange().getColumn() === x[1];
    });
    if (!already) sh.getRange(1, x[1], sh.getMaxRows(), 1).protect().setDescription('System-generated ID').setWarningOnly(true);
  });

  var def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  ss.setSpreadsheetTimeZone(TZ);
}

function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'reconcilePending') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('reconcilePending').timeBased().everyMinutes(10).create();
}

/* ======================================================================= */
/* Sheet helpers                                                           */
/* ======================================================================= */

/** Container-bound script: only ever touches the workbook it lives in (scope: spreadsheets.currentonly). */
function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Missing sheet ' + name + ' — run setup()');
  return sh;
}
function indexOf_(head) {
  var h = {};
  head.forEach(function (k, i) { h[k] = i; });
  return h;
}
function rows_(name) {
  var data = sheet_(name).getDataRange().getValues();
  var head = data.shift() || [];
  return data.map(function (r) {
    var o = {};
    head.forEach(function (k, i) { o[k] = r[i]; });
    return o;
  });
}
function appendRow_(name, values) {
  appendRows_(name, [values]);
}
/** Writes as plain text so Sheets never re-interprets phone numbers, dates or times. */
function appendRows_(name, rows) {
  if (!rows.length) return;
  var sh = sheet_(name);
  var range = sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length);
  range.setNumberFormat('@');
  range.setValues(rows.map(function (r) { return r.map(safe_); }));
}
function stamp_(d) { return fmt_(d || new Date(), 'yyyy-MM-dd HH:mm:ss'); }
function parseStamp_(s) {
  if (s instanceof Date) return s;
  try { return Utilities.parseDate(String(s), TZ, 'yyyy-MM-dd HH:mm:ss'); } catch (e) { return new Date(0); }
}

function writeSubmission_(id, b, svc, now, appt, status, idem) {
  var p = b.patient;
  var sub = (svc.subServices || {})[b.subServiceId] || b.subServiceId || '';
  appendRow_(SHEETS.SUBMISSIONS, [
    id, fmt_(now, 'yyyy-MM-dd'), fmt_(now, 'HH:mm:ss'), fullName_(p), p.firstName, p.lastName, p.phone, p.email,
    p.dob, p.healthCard || '', svc.id, svc.name, sub, b.questionnaireVersion || '', svc.appointmentRequired ? 'Yes' : 'No',
    appt ? appt.date : '', appt ? appt.time : '', appt ? appt.bookingId : '', 'Accepted ' + fmt_(now, 'yyyy-MM-dd HH:mm'),
    String((b.consent && b.consent.text) || '').slice(0, 1000), status, idem,
  ]);
}

function writeResponses_(id, b, svc, now) {
  var name = fullName_(b.patient);
  var d = fmt_(now, 'yyyy-MM-dd');
  var t = fmt_(now, 'HH:mm:ss');
  appendRows_(SHEETS.RESPONSES, (b.answers || []).map(function (a) {
    return [id, name, svc.id, svc.name, b.questionnaireVersion || '', a.questionId, String(a.question || '').slice(0, 500), String(a.answer || ''), d, t];
  }));
}

function findRow_(name, col, value) {
  var sh = sheet_(name);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var c = head.indexOf(col) + 1;
  if (c < 1 || sh.getLastRow() < 2) return null;
  var hit = sh.getRange(2, c, sh.getLastRow() - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return hit ? { sh: sh, row: hit.getRow(), h: indexOf_(head) } : null;
}

function setBookingStatus_(bookingId, status, eventId) {
  var f = findRow_(SHEETS.BOOKINGS, 'Booking ID', bookingId);
  if (!f) return;
  f.sh.getRange(f.row, f.h['Booking Status'] + 1).setValue(status);
  if (eventId !== undefined) f.sh.getRange(f.row, f.h['Calendar Event ID'] + 1).setValue(eventId);
  f.sh.getRange(f.row, f.h['Updated At'] + 1).setValue(stamp_());
}

function setSubmissionStatus_(submissionId, status) {
  var f = findRow_(SHEETS.SUBMISSIONS, 'Submission ID', submissionId);
  if (f) f.sh.getRange(f.row, f.h['Submission Status'] + 1).setValue(status);
}

function updateSubmissionAppt_(submissionId, date, time) {
  var f = findRow_(SHEETS.SUBMISSIONS, 'Submission ID', submissionId);
  if (!f) return;
  f.sh.getRange(f.row, f.h['Appointment Date'] + 1).setValue(date);
  f.sh.getRange(f.row, f.h['Appointment Time'] + 1).setValue(time);
}

function findByIdempotency_(idem) {
  var f = findRow_(SHEETS.SUBMISSIONS, 'Idempotency Key', idem);
  if (!f) return null;
  var r = f.sh.getRange(f.row, 1, 1, f.sh.getLastColumn()).getValues()[0];
  var status = r[f.h['Submission Status']];
  var res = { ok: true, submissionId: r[f.h['Submission ID']] };
  if (r[f.h['Booking ID']]) {
    if (status !== 'Confirmed') return { ok: false, code: 'DUPLICATE', message: 'This request is already being processed. Please call the pharmacy if you need help.' };
    var svc = getService_(r[f.h['Service ID']]);
    var d = asYmd_(r[f.h['Appointment Date']]);
    var t = asHHmm_(r[f.h['Appointment Time']]);
    var end = new Date(toInstant_(d, t).getTime() + (svc ? svc.duration : 15) * 60000);
    res.bookingId = r[f.h['Booking ID']];
    res.appointment = { date: d, time: t, endTime: fmt_(end, 'HH:mm') };
  }
  return res;
}

/** Technical log — never contains patient data or answers. */
function log_(refId, action, status, errorCode, calSync, resolution) {
  try {
    appendRow_(SHEETS.LOGS, [newId_('L'), refId, stamp_(), action, status, errorCode || '', calSync || '', resolution || '']);
  } catch (e) { /* logging must never break a booking */ }
}

/* ======================================================================= */
/* Config                                                                  */
/* ======================================================================= */

var settingsMemo_ = null;
function getSettings_() {
  if (settingsMemo_) return settingsMemo_;
  var kv = {};
  rows_(SHEETS.SETTINGS).forEach(function (r) { kv[String(r.Key).trim()] = String(r.Value).trim(); });
  var days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var hours = days.map(function (d) {
    var v = kv['HOURS_' + d] || 'closed';
    var m = v.match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
    return m ? [m[1], m[2]] : null;
  });
  settingsMemo_ = {
    CALENDAR_ID: kv.CALENDAR_ID || '',
    SLOT_INTERVAL_MIN: Math.max(5, Number(kv.SLOT_INTERVAL_MIN) || 15),
    ADVANCE_DAYS: Math.max(1, Number(kv.ADVANCE_DAYS) || 30),
    MIN_NOTICE_MIN: Math.max(0, Number(kv.MIN_NOTICE_MIN) || 0),
    PENDING_TIMEOUT_MIN: Math.max(5, Number(kv.PENDING_TIMEOUT_MIN) || 10),
    HOURS: hours,
  };
  return settingsMemo_;
}

function getServicesMap_() {
  var map = {};
  rows_(SHEETS.SERVICES).forEach(function (r) {
    var id = String(r['Service ID']).trim();
    if (!id) return;
    map[id] = {
      id: id,
      name: String(r['Service Name']),
      active: String(r['Service Status']).toLowerCase() === 'active',
      appointmentRequired: String(r['Appointment Required']).toLowerCase() === 'yes',
      duration: Number(r['Appointment Duration (min)']) || 15,
      buffer: Number(r['Buffer Duration (min)']) || 0,
      version: String(r['Questionnaire Version']),
    };
  });
  return map;
}
function getService_(id) { return getServicesMap_()[String(id || '')] || null; }

/* ======================================================================= */
/* Utilities                                                               */
/* ======================================================================= */

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
/** Spreadsheet formula-injection guard. */
function safe_(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}
function str_(v, min, max) { return typeof v === 'string' && v.trim().length >= min && v.length <= max; }
function fullName_(p) { return String(p.firstName).trim() + ' ' + String(p.lastName).trim(); }
function newId_(prefix) {
  return 'RTP-' + prefix + '-' + fmt_(new Date(), 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
}
function fmt_(d, pattern) { return Utilities.formatDate(d, TZ, pattern); }
/** Toronto wall-clock → absolute instant (handles EST/EDT). */
function toInstant_(ymd, hhmm) { return Utilities.parseDate(ymd + ' ' + hhmm, TZ, 'yyyy-MM-dd HH:mm'); }
function addDays_(ymd, n) {
  var p = ymd.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}
function weekdayOf_(ymd) {
  var p = ymd.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
}
function toMin_(hhmm) { var p = hhmm.split(':').map(Number); return p[0] * 60 + p[1]; }
function minToHHmm_(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
/** Cells may come back as Date objects if someone retyped them; normalise. */
function asYmd_(v) { return v instanceof Date ? fmt_(v, 'yyyy-MM-dd') : String(v || '').trim(); }
function asHHmm_(v) {
  if (v instanceof Date) return fmt_(v, 'HH:mm');
  var s = String(v || '').trim();
  var m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
