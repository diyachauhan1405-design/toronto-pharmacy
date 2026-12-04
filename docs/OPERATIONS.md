# Staff guide

## Blocking time
- **Easiest:** create an event in the appointment Google Calendar (shown as *Busy*). Any overlapping slots disappear from the website within ~30 seconds. Events marked *Free* do not block.
- Whole day off / holiday: an all-day *Busy* event, or a row in **Blocked Dates** with only the date.
- Partial block: **Blocked Dates** row with Start and End (HH:mm, Toronto time).
- Regular hours: **Settings → HOURS_MON…SUN** (e.g. `09:00-18:00` or `closed`).

## Cancelling an appointment
1. Open **Appointment Bookings**, click any cell in the booking's row.
2. **Pharmacy Tools → Cancel selected booking**.
   Updates the booking + submission status, deletes the Calendar event, frees the slot, writes a log row.

## Rescheduling
1. Select the booking row → **Pharmacy Tools → Reschedule selected booking…**
2. Enter the new date/time, e.g. `2026-12-18 14:30`. The script checks availability (hours, blocks, Calendar, other bookings), moves the Calendar event and updates the Sheet.

⚠️ Do **not** cancel or move website appointments by editing the Calendar or the Sheet directly — always use the menu so both stay in sync.

## Failures & reconciliation
- A booking stays **Pending** (slot held) if the Calendar event couldn't be confirmed. Every 10 minutes `reconcilePending` either confirms it (event found) or marks it **Released** (slot freed). Run it any time via the menu.
- **Failed** = Calendar event could not be created; the patient was told the booking did not go through.
- Check **System Logs** for rows with *Integration Status = Failed* or a *Resolution Status* that asks for action.
