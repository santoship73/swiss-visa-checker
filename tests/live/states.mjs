// Every loading, empty and error screen at phone size. Made-up people and files only.
// Usage: node --env-file=.env.local tests/live/states.mjs <files folder> <screenshot folder>   (needs `npm run dev` running)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api.js";
import { clean, signIn, storageItems } from "./people.mjs";
const [dir, shots] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(shots, { recursive: true });
const people = await signIn(4), browser = await chromium.launch({ channel: "chrome" }); let failed = 0;
const TRIP = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-10", returnDate: "2027-05-20", adult: true, workStatus: "employed" };
await Promise.all(people.map((p) => new ConvexHttpClient(process.env.CONVEX_URL, { auth: p.accessToken }).mutation(api.applications.saveTrip, { trip: TRIP })));
async function open(p, before) {
  const c = await browser.newContext(devices["Pixel 7"]), page = await c.newPage(), errors = []; page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message));
  if (p) await c.addInitScript((i) => { for (const [k, v] of i) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, storageItems(p)); await before?.(page); return { c, page, errors };
}
/** Looks for the words, that it fits, that at most one main button shows, and that there's a way forward. */
async function see(page, errors, name, words, forward = true) {
  let why = ""; try { await page.getByText(words).first().waitFor(); } catch { why = "words not shown; "; }
  const r = await page.evaluate(() => ({ fits: document.documentElement.scrollWidth <= innerWidth, main: [...document.querySelectorAll(".primary")].filter((x) => x.offsetParent).length, ways: [...document.querySelectorAll("main button, main a")].filter((x) => x.offsetParent && !x.disabled).length }));
  if (!r.fits) why += "too wide; "; if (r.main > 1) why += `${r.main} main buttons; `; if (forward && !r.ways) why += "dead end; "; if (errors.length) why += errors.join().slice(0, 200);
  if (why) failed++; console.log(`${why ? "FAIL" : "PASS"}  ${name} ${why}`); await page.screenshot({ path: join(shots, name.replace(/[^a-z0-9]+/gi, "-") + ".png"), fullPage: true });
}
const upload = (page, f) => page.locator("input[type=file]").setInputFiles(join(dir, f));
async function loading() {
  const { page, errors } = await open(people[0], (p) => p.routeWebSocket(/127\.0\.0\.1|convex/, () => {})); await page.goto(url); await see(page, errors, "Loading 1 opening the app", /Signing you in|Opening your checklist/, false); await see(page, errors, "Error 1 opening takes too long", "We couldn't open your checklist");
}
async function uploading() {
  const { page, errors, c } = await open(people[1]); await page.goto(url + "/#/document/insurance"); await page.getByRole("button", { name: "Choose a file" }).waitFor(); let mode = "wait", free;
  await page.route("**/upload", async (r) => { if (r.request().method() === "OPTIONS") return r.continue(); if (mode === "wait") { await new Promise((ok) => { free = ok; }); return r.abort(); } if (mode === "cut") return r.abort(); return r.fulfill({ status: mode, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(mode === 403 ? { error: "Uploads are switched off." } : {}) }); });
  await upload(page, "good-insurance.pdf"); await see(page, errors, "Loading 2 uploading", "Keep this page open."); free(); await see(page, errors, "Error 2 connection dropped", "The connection dropped, and nothing was saved.");
  mode = 500; await upload(page, "good-insurance.pdf"); await see(page, errors, "Error 3 server problem", "The upload didn't work. Please try again."); mode = 403; await upload(page, "good-insurance.pdf"); await see(page, errors, "Error 4 uploads switched off", "Uploads are switched off.");
  await upload(page, "d6-over.pdf"); await see(page, errors, "Error 5 file too large", "is larger than 5 MB"); await page.unroute("**/upload"); await c.setOffline(true); await see(page, errors, "Error 6 offline", "You're offline."); await c.setOffline(false);
  await upload(page, "good-insurance.pdf"); await see(page, errors, "Loading 3 reading", "Reading your document"); await see(page, errors, "Result not sure, passport missing", "We need your passport first");
  await page.getByRole("button", { name: "Delete this document" }).click(); await see(page, errors, "Asking before deleting", "Delete this document?"); await page.getByRole("button", { name: "Yes, delete it" }).click(); await see(page, errors, "Empty 1 after deleting", "Choose a file");
}
async function empty() {
  const { page, errors } = await open(people[2]); await page.goto(url); await see(page, errors, "Empty 2 checklist", "Let's start with your passport"); await page.goto(url + "/#/timeline"); await see(page, errors, "Empty 3 timeline", "Nothing to compare yet."); await page.goto(url + "/#/account"); await see(page, errors, "Empty 4 account", "You have no documents stored.");
  await page.goto(url + "/#/document/nothing"); await see(page, errors, "Error 7 unknown address", "Your checklist");
}
async function badFiles() {
  const { page, errors } = await open(people[3]); for (const [f, id, words, name] of [["d5-damaged.pdf", "bank", /damaged|couldn't open/, "Error 8 damaged file"], ["d1-locked.pdf", "itr", /password/, "Error 9 locked PDF"], ["bad-unreadable-passport.jpg", "passport", /too blurry|couldn't tell whether this is a passport/, "Error 10 unreadable photo"]]) { await page.goto(`${url}/#/document/${id}`); await page.getByRole("button", { name: "Choose a file" }).waitFor(); await upload(page, f); await page.getByText(words).first().waitFor({ timeout: 45000 }).catch(() => {}); await see(page, errors, name, words); }
}
for (const r of await Promise.allSettled([loading(), uploading(), empty(), badFiles()])) if (r.status === "rejected") { failed++; console.log("FAIL  stopped", String(r.reason).slice(0, 500)); }
await browser.close(); await clean(people.map((p) => p.userId)); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
