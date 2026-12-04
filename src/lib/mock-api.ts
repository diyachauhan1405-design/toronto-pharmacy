/**
 * In-memory stand-in for the Apps Script API (development only, dummy data).
 * Mirrors the server rules: global single-capacity slots across ALL services,
 * duration-based overlap checks, buffer, minimum notice, past-slot filtering,
 * and a fake "busy" Calendar event (12:00–13:00 daily) to demo calendar blocking.
 */
import type { BookingConfig, Slot, SubmitPayload, SubmitResult } from "./api";
import { addDays, fromMinutes, toMinutes, torontoNowMinutes, torontoToday, weekday } from "./time";

const SETTINGS = {
  slotInterval: 15,
  bufferMinutes: 0,
  minNoticeMinutes: 60,
  advanceDays: 30,
  // 0=Sun..6=Sat
  hours: { 0: null, 1: ["09:00", "18:00"], 2: ["09:00", "18:00"], 3: ["09:00", "18:00"], 4: ["09:00", "18:00"], 5: ["09:00", "18:00"], 6: ["10:00", "16:00"] } as Record<number, [string, string] | null>,
  durations: { "flu-shot": 15, "covid-vaccine": 15, "minor-ailments": 15, consultation: 30 } as Record<string, number>,
  calendarBusy: [{ start: "12:00", end: "13:00" }],
};

interface Booking { date: string; start: number; end: number; bookingId: string }
const bookings: Booking[] = [];
const idempotency = new Map<string, SubmitResult>();
let counter = 1000;

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function busyRanges(date: string): [number, number][] {
  const buf = SETTINGS.bufferMinutes;
  return [
    ...bookings.filter((b) => b.date === date).map((b) => [b.start - buf, b.end + buf] as [number, number]),
    ...SETTINGS.calendarBusy.map((e) => [toMinutes(e.start), toMinutes(e.end)] as [number, number]),
  ];
}

function computeSlots(serviceId: string, date: string): Slot[] {
  const hours = SETTINGS.hours[weekday(date)];
  const today = torontoToday();
  if (!hours || date < today || date > addDays(today, SETTINGS.advanceDays)) return [];
  const duration = SETTINGS.durations[serviceId] ?? 15;
  const open = toMinutes(hours[0]);
  const close = toMinutes(hours[1]);
  const earliest = date === today ? torontoNowMinutes() + SETTINGS.minNoticeMinutes : -1;
  const busy = busyRanges(date);
  const slots: Slot[] = [];
  for (let t = open; t + duration <= close; t += SETTINGS.slotInterval) {
    if (t < earliest) continue;
    const end = t + duration;
    const overlaps = busy.some(([s, e]) => t < e && end > s);
    slots.push({ time: fromMinutes(t), available: !overlaps });
  }
  return slots;
}

export const mockApi = {
  async config(): Promise<BookingConfig> {
    await delay(150);
    return { advanceDays: SETTINGS.advanceDays, timeZone: "America/Toronto" };
  },
  async availability(serviceId: string, date: string): Promise<Slot[]> {
    await delay(350);
    return computeSlots(serviceId, date);
  },
  async submit(p: SubmitPayload): Promise<SubmitResult> {
    await delay(900);
    if (p.website) return { ok: false, code: "VALIDATION", message: "Invalid submission." };
    const prior = idempotency.get(p.idempotencyKey);
    if (prior) return prior;
    const submissionId = `RTP-S-${++counter}`;
    let result: SubmitResult;
    if (p.appointment) {
      const slot = computeSlots(p.serviceId, p.appointment.date).find((s) => s.time === p.appointment!.time);
      if (!slot || !slot.available) {
        return {
          ok: false,
          code: "SLOT_UNAVAILABLE",
          message: "The selected appointment slot is no longer available. Please select another available time slot to continue.",
        };
      }
      const start = toMinutes(p.appointment.time);
      const end = start + (SETTINGS.durations[p.serviceId] ?? 15);
      const bookingId = `RTP-B-${counter}`;
      bookings.push({ date: p.appointment.date, start, end, bookingId });
      result = { ok: true, submissionId, bookingId, appointment: { ...p.appointment, endTime: fromMinutes(end) } };
    } else {
      result = { ok: true, submissionId };
    }
    idempotency.set(p.idempotencyKey, result);
    // eslint-disable-next-line no-console
    console.info("[mock] stored submission", { submissionId, serviceId: p.serviceId, answers: p.answers.length });
    return result;
  },
};
