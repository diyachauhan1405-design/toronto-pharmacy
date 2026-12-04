# Google Sheets, Calendar & Apps Script setup

All Google resources must be **owned by the pharmacy's Google account** (Workspace recommended; MFA enabled on every account with access). Use dummy data only until the pharmacy approves the arrangement for real patient data (§11).

## 1. Workbook
1. Signed in as the pharmacy account, create a Google Sheet named "Renew Toronto Pharmacy – Patient Records".
2. Share it **only** with authorised staff (Editor) — never "Anyone with the link".

## 2. Script
1. In the Sheet: **Extensions → Apps Script**.
2. Replace `Code.gs` with `apps-script/Code.gs` from this repo.
3. Project Settings → tick "Show appsscript.json", replace it with `apps-script/appsscript.json`.
4. Run `setup` once (authorise when asked). This creates all tabs, headers, filters, frozen rows, text formats, ID-column protection and default settings.
5. Run `installTriggers` once (reconciliation every 10 minutes).
6. Reload the Sheet — a **Pharmacy Tools** menu appears.

## 3. Calendar
1. Create (or pick) the appointment calendar in the pharmacy account.
2. Calendar settings → *Integrate calendar* → copy the **Calendar ID** into **Settings → CALENDAR_ID**.
3. Keep the calendar private (not public).

## 4. Configure
Fill in **Settings** (hours, interval, notice, advance days) and **Services** (durations, buffers, Active/Inactive).
Service IDs must match `src/config/services.ts`.

## 5. Deploy the web app
1. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**.
2. Copy the `/exec` URL into the site's `NEXT_PUBLIC_API_URL` and rebuild.
3. After any change to `Code.gs`: **Deploy → Manage deployments → Edit → New version** (the URL stays the same).

"Anyone" access is required so patients can submit without a Google login. The endpoint exposes no read access to
records: it only returns free/busy slot times and the caller's own confirmation.

## Security notes
- Scope `spreadsheets.currentonly`: the script can only open this one workbook.
- Server-side validation, honeypot + per-email rate-limit, formula-injection escaping, no PHI in `System Logs`.
- Calendar events contain only the booking reference + service name and are marked **Private**.
- The site stores nothing in browser storage and never puts patient data in URLs.
- Back-ups: File → Version history is automatic; additionally schedule a periodic export per the pharmacy's retention policy.
