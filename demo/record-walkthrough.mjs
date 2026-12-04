// Records a captioned walkthrough of the Renew Toronto Pharmacy site (production build, mock mode).
// Usage: node record.mjs <path-to-out-dir> <output-dir>
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(process.argv[2]);
const DEST = path.resolve(process.argv[3]);
fs.mkdirSync(DEST, { recursive: true });

// ---------- tiny static server for the exported site
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = path.join(OUT, p);
  if (!f.startsWith(OUT)) return res.writeHead(403).end();
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) f = path.join(OUT, "404.html");
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4319, r));
const BASE = "http://localhost:4319";

// ---------- overlay helpers injected into every page (outside <body> to avoid hydration issues)
const overlayInit = () => {
  const install = () => {
    if (document.getElementById("__demo_cursor")) return;
    const root = document.documentElement;
    const style = document.createElement("style");
    style.textContent = `
      #__demo_cursor{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
        background:rgba(30,90,82,.35);border:2px solid #1e5a52;pointer-events:none;transition:transform .15s;left:-50px;top:-50px}
      #__demo_cursor.down{transform:scale(.7);background:rgba(233,154,58,.55);border-color:#e99a3a}
      #__demo_cap{position:fixed;z-index:2147483646;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;
        max-width:min(88vw,900px);padding:14px 26px;border-radius:999px;background:rgba(10,35,33,.92);color:#fff;
        font:600 20px/1.35 ui-sans-serif,system-ui,-apple-system,sans-serif;text-align:center;letter-spacing:.01em;
        box-shadow:0 12px 40px rgba(0,0,0,.25);transition:opacity .45s,transform .45s;pointer-events:none}
      #__demo_cap.on{opacity:1;transform:translate(-50%,0)}
      #__demo_cap small{display:block;font-weight:500;font-size:15px;color:#aedcd3;margin-top:2px}
      @media (max-width:500px){#__demo_cap{font-size:15px;padding:10px 18px;bottom:18px;border-radius:18px}#__demo_cap small{font-size:12px}}`;
    root.appendChild(style);
    const c = document.createElement("div"); c.id = "__demo_cursor"; root.appendChild(c);
    const cap = document.createElement("div"); cap.id = "__demo_cap"; root.appendChild(cap);
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => c.classList.add("down"), true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
    window.__caption = (title, sub) => {
      if (!title) return cap.classList.remove("on");
      cap.innerHTML = title + (sub ? `<small>${sub}</small>` : "");
      cap.classList.add("on");
    };
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install); else install();
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function helpers(page) {
  let mx = 0, my = 0;
  return {
    async caption(title, sub, hold = 0) {
      await page.evaluate(([t, s]) => window.__caption?.(t, s), [title, sub ?? ""]);
      if (hold) await sleep(hold);
    },
    async moveTo(locator) {
      await locator.scrollIntoViewIfNeeded();
      await sleep(250);
      const b = await locator.boundingBox();
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.move(x, y, { steps: 22 });
      mx = x; my = y;
      await sleep(200);
    },
    async click(locator, pause = 500) {
      await this.moveTo(locator);
      await page.mouse.down(); await sleep(90); await page.mouse.up();
      await sleep(pause);
    },
    async type(locator, text, delay = 55) {
      await this.click(locator, 150);
      await locator.pressSequentially(text, { delay });
      await sleep(250);
    },
    async scrollBy(dy, steps = 30, stepMs = 22) {
      for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await sleep(stepMs); }
      await sleep(300);
    },
  };
}

const card = (title, sub, foot) => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%}body{display:grid;place-items:center;background:
  radial-gradient(900px 500px at 85% -10%,rgba(79,165,151,.45),transparent 60%),radial-gradient(700px 400px at -10% 110%,rgba(242,181,99,.28),transparent 60%),#0a2321;
  color:#fff;font-family:Georgia,'Times New Roman',serif;text-align:center}
  .logo{display:inline-grid;place-items:center;width:88px;height:88px;border-radius:24px;background:#fff;margin-bottom:28px;animation:pop .7s both}
  h1{font-size:64px;font-weight:600;letter-spacing:-.02em;margin:0;animation:up .8s .15s both}
  p{font:500 24px/1.5 ui-sans-serif,system-ui,sans-serif;color:#aedcd3;margin:16px 0 0;animation:up .8s .35s both}
  .foot{font:500 18px ui-sans-serif,system-ui,sans-serif;color:#7dc3b7;margin-top:40px;animation:up .8s .55s both}
  @keyframes up{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
  @keyframes pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}</style></head><body><div>
  <div class="logo"><svg viewBox="0 0 64 64" width="56" height="56"><path d="M27 16h10v11h11v10H37v11H27V37H16V27h11z" fill="#1e5a52"/></svg></div>
  <h1>${title}</h1><p>${sub}</p>${foot ? `<div class="foot">${foot}</div>` : ""}</div></body></html>`;

const browser = await chromium.launch();

// =====================================================================
// DESKTOP
// =====================================================================
{
  const W = 1600, H = 900;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(DEST, "raw-desktop"), size: { width: W, height: H } }, timezoneId: "America/Toronto" });
  await ctx.addInitScript(overlayInit);
  const page = await ctx.newPage();
  const h = helpers(page);

  // Title card
  await page.setContent(card("Renew Toronto Pharmacy", "Website walkthrough · services, questionnaires & centralised booking", "Built with Google Sheets + Google Calendar integration"));
  await sleep(4200);

  // Home
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.mouse.move(800, 450);
  await sleep(700);
  await h.caption("A modern, premium homepage", "Clear calls-to-action and quick access to every service", 3200);
  await h.moveTo(page.getByRole("link", { name: /Flu Shot/ }).first());
  await sleep(900);
  await h.caption("Services grouped by category", "Prescriptions · Vaccinations · Pharmacist care");
  await h.scrollBy(900, 40);
  await sleep(1600);
  await h.scrollBy(700, 35);
  await sleep(1400);
  await h.caption("Prescription requests without the line-up", "Refills, transfers and pickups — no appointment needed");
  await h.scrollBy(650, 30);
  await sleep(2000);
  await h.caption("Hours, location and booking always in reach");
  await h.scrollBy(600, 30);
  await sleep(2200);
  await h.caption(null);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(1300);

  // Mega menu
  await h.moveTo(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Services" }));
  await h.caption("Every service one hover away", "", 2400);
  await h.click(page.getByRole("link", { name: "Minor Ailments" }).first(), 1200);
  await page.waitForURL(/minor-ailments/);
  await page.mouse.move(1150, 520, { steps: 18 });
  await sleep(400);

  // Service page
  await h.caption("Each service has its own page", "Description, eligibility, sub-services and a clear booking button", 3000);
  await h.scrollBy(380, 25);
  await sleep(1200);
  await h.caption("19 minor ailment conditions — pick one to start", "", 1500);
  await h.click(page.getByRole("link", { name: /Urinary tract infection/ }), 1200);
  await page.waitForURL(/book/);
  await page.waitForSelector("text=A few questions");
  await sleep(600);

  // Questionnaire
  await h.caption("Service-specific questionnaire", "Condition pre-selected, progress indicator, mandatory fields marked", 2600);
  await h.click(page.getByRole("button", { name: "Continue" }), 600);
  await h.caption("Built-in validation", "Required answers can't be skipped", 2400);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(700);
  await h.type(page.getByLabel(/Briefly describe your symptoms/), "Burning when urinating, started two days ago.", 35);
  await h.moveTo(page.getByLabel(/How long have you had/));
  await page.getByLabel(/How long have you had/).selectOption("2–7 days");
  await sleep(600);
  const tried = page.getByRole("group", { name: /tried any treatment/ });
  await h.click(tried.getByText("Yes", { exact: true }), 700);
  await h.caption("Conditional logic", "Follow-up questions appear only when they apply", 1600);
  await h.type(page.getByLabel(/What did you try/), "Drank more water, no improvement.", 30);
  const allergy = page.getByRole("group", { name: /medication allergies/ });
  await h.click(allergy.getByText("No", { exact: true }), 600);
  await h.caption(null);
  await h.click(page.getByRole("button", { name: "Continue" }), 900);

  // Details
  await h.caption("Patient information", "Only what the pharmacy needs — never stored in the browser or URL");
  await h.type(page.getByLabel("First name"), "Alex", 60);
  await h.type(page.getByLabel("Last name"), "Sample", 60);
  await h.click(page.getByLabel("Date of birth"), 150);
  await page.getByLabel("Date of birth").fill("1988-04-12");
  await sleep(400);
  await h.type(page.getByLabel("Phone number"), "416-555-0142", 50);
  await h.type(page.getByLabel("Email address"), "alex.sample@example.com", 35);
  await h.caption(null);
  await h.click(page.getByRole("button", { name: "Continue" }), 1200);

  // Slots
  await h.caption("Live appointment availability", "Toronto time · past and too-soon slots hidden automatically", 1500);
  const days = page.getByRole("option");
  const n = await days.count();
  let target = null;
  for (let i = 1; i < n; i++) {
    const label = await days.nth(i).getAttribute("aria-label");
    if (/^(Monday|Tuesday|Wednesday|Thursday|Friday)/.test(label)) { target = days.nth(i); break; }
  }
  await h.click(target, 1500);
  await h.moveTo(page.getByRole("button", { name: /12:00 PM/ }));
  await h.caption("Busy time in Google Calendar blocks slots", "Here a 12:00–1:00 PM calendar event removes overlapping times", 3600);
  await h.click(page.getByRole("button", { name: /^2:30 PM/ }), 900);
  await h.caption(null);
  await h.click(page.getByRole("button", { name: "Continue" }), 1100);

  // Review
  await h.caption("Review everything before confirming", "Any step can be edited without losing answers", 1500);
  await h.scrollBy(500, 30);
  await sleep(1200);
  await h.click(page.getByRole("checkbox").first(), 700);
  await h.caption("Consent captured with every submission", "", 1200);
  await h.click(page.getByRole("button", { name: "Confirm appointment" }), 300);
  await h.caption("Securely saved to Google Sheets + Google Calendar", "Slot is locked server-side so two patients can never book the same time");
  await page.waitForSelector("text=Your appointment is confirmed");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(2600);
  await h.caption("Confirmation with reference number", "Name, service, date & time, address and pharmacy phone", 3400);
  await h.caption(null);

  // Cross-service blocking
  await h.click(page.getByRole("link", { name: "Back to home" }), 1200);
  await h.caption("Now a different patient books a different service…", "", 1800);
  await h.click(page.getByRole("link", { name: /Flu Shot/ }).first(), 1200);
  await page.waitForSelector("text=A few questions");
  await h.caption("Flu shot screening questionnaire");
  for (const [name, ans] of [[/unwell today/, "No"], [/allergies to vaccines/, "No"], [/serious reaction/, "No"], [/weakens your immune/, "No"], [/pregnant or breastfeeding/, "Not applicable"], [/other vaccine in the last 14/, "No"]]) {
    await h.click(page.getByRole("group", { name }).getByText(ans, { exact: true }), 250);
  }
  await h.caption(null);
  await h.click(page.getByRole("button", { name: "Continue" }), 900);
  await page.getByLabel("First name").fill("Jordan");
  await page.getByLabel("Last name").fill("Example");
  await page.getByLabel("Date of birth").fill("1975-09-30");
  await page.getByLabel("Phone number").fill("647-555-0199");
  await page.getByLabel("Email address").fill("jordan@example.com");
  // trigger React state (fill dispatches input events)
  await sleep(500);
  await h.caption("Details entered…", "", 900);
  await h.click(page.getByRole("button", { name: "Continue" }), 1200);
  await h.click(target, 1600);
  await h.moveTo(page.getByRole("button", { name: /^2:30 PM/ }));
  await h.caption("2:30 PM is now unavailable — across every service", "One shared appointment capacity, with full-duration overlap checks", 4800);
  await h.caption(null);
  await sleep(500);

  await page.close();
  await ctx.close();
}

// =====================================================================
// MOBILE
// =====================================================================
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false, recordVideo: { dir: path.join(DEST, "raw-mobile"), size: { width: 390, height: 844 } }, timezoneId: "America/Toronto" });
  await ctx.addInitScript(overlayInit);
  const page = await ctx.newPage();
  const h = helpers(page);
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.mouse.move(200, 400);
  await sleep(600);
  await h.caption("Fully responsive", "Designed mobile-first for patients on their phones", 2800);
  await h.scrollBy(700, 35);
  await sleep(1000);
  await h.scrollBy(900, 40);
  await sleep(900);
  await h.caption(null);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(1000);
  await h.click(page.getByRole("button", { name: "Open menu" }), 600);
  await h.caption("Mobile menu with quick service access", "", 2800);
  await h.click(page.getByRole("link", { name: "Book appointment" }).last(), 1500);
  await h.caption("The same booking flow, sized for touch", "", 1200);
  await h.click(page.getByRole("button", { name: /COVID-19 Vaccine/ }), 900);
  await h.click(page.getByRole("group", { name: /received a COVID-19 vaccine before/ }).getByText("Yes", { exact: true }), 900);
  await h.caption("Conditional question: last dose date", "", 2600);
  await h.caption(null);
  await sleep(400);
  await page.close();
  await ctx.close();
}

// =====================================================================
// END CARD (desktop size)
// =====================================================================
{
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, recordVideo: { dir: path.join(DEST, "raw-end"), size: { width: 1600, height: 900 } } });
  const page = await ctx.newPage();
  await page.setContent(card("Renew Toronto Pharmacy", "No database · No admin dashboard · Managed from Google Sheets & Calendar", "416-900-3851"));
  await sleep(4500);
  await page.close();
  await ctx.close();
}

await browser.close();
server.close();
console.log("done");
