# Reference website audit (Requirements §2, Phase 1)

**Status: BLOCKED.** On 2026-12-04 `https://renewtorontopharmacy.ca/4169003851` (and the domain root) redirected
to `/notfound/404` ("Page Not Found — Please contact your pharmacy or clinic") in both an automated scraper and a
real Chrome browser. The site is a BookMyPharmacy (Firestore-backed) single-page app; the pharmacy profile appears
to be unpublished or misconfigured.

The only content retrievable was the site metadata, which advertises:
> pharmacy booking, prescription refill, book pharmacy appointment, medication pickup, walk-in clinic,
> flu shot / flu vaccine, COVID-19 vaccine, minor ailments

## What was built in the meantime
The services in `src/config/services.ts` are seeded from that list. **Every questionnaire is marked
`verified: false`** — question wording, order, options and conditional rules are reasonable drafts only and
**must not go live** until replaced/confirmed (§4.1: medical/eligibility questions must not be rewritten
without pharmacy approval).

| Service | Type | Source | To confirm |
|---|---|---|---|
| Prescription Refill | Request (no slot) | metadata | questions, delivery option exists? |
| Prescription Transfer | Request (no slot) | §3.4 example | does the reference offer it? |
| Medication Pickup | Request (no slot) | metadata | questions |
| Flu Shot | Appointment | metadata | screening questions, duration |
| COVID-19 Vaccine | Appointment | metadata | screening questions, conditional dose date |
| Minor Ailments (19 conditions) | Appointment | metadata | list of conditions, per-condition questions |
| Pharmacist Consultation ("walk-in clinic") | Appointment | metadata | naming, questions |

## Action needed from the pharmacy / BookMyPharmacy
1. Restore the reference page (or share an export / screenshots of every service and questionnaire).
2. For each service record: questions (exact wording), answer options, required/optional, conditional logic,
   eligibility messages, patient fields, booking-for-someone-else, confirmation text.
3. Confirm §15 items: hours, durations, slot interval, buffer, holidays, advance/min notice, Google account &
   calendar, Sheet access list, address/email, logo, cancellation/rescheduling policy, consent wording, privacy approval.

Once confirmed, edit `src/config/services.ts`, bump each questionnaire `version`, set `verified: true`,
and mirror IDs/durations in the **Services** sheet.
