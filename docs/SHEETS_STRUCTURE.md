# Workbook structure

All tabs have frozen, filterable headers. ID columns are protected (warning on edit). Rows are only ever appended.

| Tab | One row per | Key columns |
|---|---|---|
| **Patient Submissions** | submission | Submission ID, date/time, patient name/phone/email/DOB/health card, service, sub-service, questionnaire version, appointment required/date/time, Booking ID, consent status + text, Submission Status (Received / Pending / Confirmed / Booking failed / Cancelled), Idempotency Key |
| **Questionnaire Responses** | answered question | Submission ID, Patient Name, Service ID/Name, version, Question ID, exact Question, Answer, date/time |
| **Appointment Bookings** | booking | Booking ID, Submission ID, Patient, Service, Date, Start, End, Time Zone, Booking Status (Pending / Confirmed / Cancelled / Failed / Released), Calendar Event ID, Created/Updated At, Service ID |
| **Services** | service | Service ID, Name, Status (Active/Inactive), Appointment Required, Duration, Buffer, Questionnaire Version |
| **Settings** | setting | CALENDAR_ID, SLOT_INTERVAL_MIN, ADVANCE_DAYS, MIN_NOTICE_MIN, PENDING_TIMEOUT_MIN, HOURS_MON…HOURS_SUN |
| **Blocked Dates** | block | Date, Start/End (blank = whole day), Reason |
| **System Logs** | event | Log ID, Reference ID, timestamp, Action, Integration Status, Error Code, Calendar Sync, Resolution — **no patient data** |

**Viewing one patient's answers:** in *Questionnaire Responses* use the filter on *Submission ID* (or *Patient Name*). Tip: create a filter view per service (Data → Filter views) for quick access.
