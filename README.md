# Renew Toronto Pharmacy — Website

Public website for Renew Toronto Pharmacy with service questionnaires, centralised appointment booking, and
Google Sheets + Google Calendar integration. Built from *"Renew Toronto Pharmacy – Website Development Requirements"*.

```
Browser (static Next.js site)
   │  service → questionnaire → patient details → slot → review/consent
   ▼
Google Apps Script web app  (apps-script/Code.gs)   ← LockService, validation, IDs, idempotency
   ├── Google Sheets   (patients, answers, bookings, config, logs)
   └── Google Calendar (busy-time sync, event creation)
```

No database, no admin dashboard, no credentials in the frontend.

## Stack
- **Next.js 15 (static export)** + React 19 + TypeScript + Tailwind CSS 4 → plain HTML/JS, host anywhere (Netlify, Vercel, Cloudflare Pages, Firebase Hosting).
- **Google Apps Script** (container-bound to the pharmacy's Sheet) as the only server-side code.

## Run locally
```bash
npm install
npm run dev          # http://localhost:3000 — MOCK mode (in-memory, dummy data)
```
Mock mode mirrors the server rules (global slots, overlaps, a fake 12:00–13:00 Calendar "busy" block) so the full flow can be tested without Google.

To use the real integration, deploy the Apps Script (see [docs/GOOGLE_SETUP.md](docs/GOOGLE_SETUP.md)) and set:
```bash
cp .env.example .env.local   # then set NEXT_PUBLIC_API_URL=<web app /exec URL>
```

## Build & deploy
```bash
npm run build        # outputs ./out — upload to any static host with HTTPS
```

## Where to change things
| What | File |
|---|---|
| Services, sub-services, questionnaires, conditional logic | `src/config/services.ts` |
| Name, phone, address, display hours | `src/config/pharmacy.ts` |
| Colours / fonts (swap once the logo arrives) | `src/app/globals.css` (`@theme`) |
| Bookable hours, slot interval, notice, advance days | **Settings** tab in the Google Sheet |
| Durations, buffers, active/inactive services | **Services** tab in the Google Sheet |
| Holidays / blocked times | **Blocked Dates** tab, or a busy event in Google Calendar |

## Docs
- [docs/AUDIT_CHECKLIST.md](docs/AUDIT_CHECKLIST.md) — reference-site audit status & what must be confirmed (**read first**)
- [docs/GOOGLE_SETUP.md](docs/GOOGLE_SETUP.md) — Sheet, Calendar & Apps Script deployment
- [docs/SHEETS_STRUCTURE.md](docs/SHEETS_STRUCTURE.md) — workbook tabs & columns
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — staff guide: blocking time, cancelling, rescheduling, failures
- [docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md) — acceptance tests (§12)
