// The timeline with real uploads: made-up people, made-up PDFs, real server, Chrome.
// Usage: node --env-file=.env.local tests/live/timeline.mjs <files folder> <screenshot folder>
import { ConvexHttpClient } from "convex/browser";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { chromium, devices } from "playwright-core";
import { api } from "../../convex/_generated/api.js";
import { clean, signIn, storageItems } from "./people.mjs";
const [dir, shots] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(shots, { recursive: true });
const trip = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-10", returnDate: "2027-05-20", adult: true, workStatus: "employed" };
let failed = 0; const ok = (n, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${n} ${extra}`); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function pdf(...lines) { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([595, 842]); lines.forEach((t, i) => p.drawText(t, { x: 40, y: 790 - i * 24, size: 11, font: f })); return Buffer.from(await d.save()); }
const file = (n) => readFileSync(join(dir, n)), S = "SPECIMEN FOR TESTING", who = "Ananya Vermatest";
const insurance = (end, cover = "50,000") => pdf("TRAVEL INSURANCE CERTIFICATE - " + S, "Insurer: Bajaj Allianz General Insurance Co. Ltd", "Insured name: " + who, `Policy period: 10 May 2027 to ${end}`, `Medical expenses sum insured: EUR ${cover}`, "Valid in: all Schengen countries", "Covers repatriation for medical reasons, urgent medical attention", "and emergency hospital treatment.");
const letter = (a, b) => pdf("MADEUP TECH PRIVATE LIMITED", "To whom it may concern", `This is to certify that Ms ${who} has worked with us as Senior Analyst since 03 June 2019.`, `We have no objection to the planned trip to Switzerland from ${a} to ${b} for tourism.`, "Yours sincerely, Human Resources");
const hotels = () => pdf("HOTEL CONFIRMATION - " + S, "Guest name: " + who, "Madeup Hotel, Lucerne", "Check-in: 10 May 2027", "Check-out: 14 May 2027", "Madeup Hotel, Zermatt", "Check-in: 15 May 2027", "Check-out: 20 May 2027");
const flightFor = (name) => pdf("FLIGHT RESERVATION - " + S, "Booking reference: MADEUP", "Passenger: " + name, "10 May 2027  Bengaluru to Zurich  Departure 02:10", "20 May 2027  Zurich to Bengaluru  Departure 10:15");
const good = { passport: [file("d7-ready.png"), "p.png"], flight: [file("good-flight.pdf"), "f.pdf"], hotel: [file("good-hotel.pdf"), "h.pdf"], insurance: [file("good-insurance.pdf"), "i.pdf"], letter: [file("good-letter.txt"), "l.txt"] };
const people = await signIn(6), everyone = people.map((p) => p.userId), browser = await chromium.launch({ channel: "chrome" });
async function traveller(t = trip) {
  const p = people.pop(), db = new ConvexHttpClient(process.env.CONVEX_URL, { auth: p.accessToken }); await db.mutation(api.applications.saveTrip, { trip: t });
  const docs = async () => (await db.query(api.applications.get, {})).documents;
  async function add(papers) { // passport first, then the rest together
    for (const group of [Object.entries(papers).filter(([k]) => k === "passport"), Object.entries(papers).filter(([k]) => k !== "passport")]) await Promise.all(group.map(async ([item, [bytes, name]]) => {
      const f = new FormData(); f.set("itemId", item); f.append("files", new Blob([bytes]), name);
      const r = await (await fetch(process.env.CONVEX_SITE_URL + "/upload", { method: "POST", headers: { Authorization: "Bearer " + p.accessToken }, body: f })).json(); if (r.error) throw new Error(item + ": " + r.error);
      for (let i = 0; i < 90; i++) { const d = (await docs()).find((x) => x.itemId === item); if (d?.status === "confirm") { await db.mutation(api.documents.confirm, { id: d._id, fields: d.fields }); return; } if (d?.status === "done") return; await wait(600); }
    }));
  }
  const results = async () => Object.fromEntries((await docs()).map((d) => [d.itemId, d.result]));
  return { p, db, docs, add, results };
}
async function open(t, options = devices["Pixel 7"]) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = []; page.setDefaultTimeout(15000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await context.addInitScript((items) => { for (const [k, v] of items) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, storageItems(t.p));
  await page.goto(url + "/#/timeline"); await page.getByRole("heading", { name: "Your trip timeline" }).waitFor(); await wait(3200);
  return { page, errors, shot: (n) => page.screenshot({ path: join(shots, n + ".png"), fullPage: true }), fits: () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) };
}
const red = (page) => page.locator(".days .red").allTextContents().then((x) => x.join());

async function matching() {
  const t = await traveller(), { page, shot, fits, errors } = await open(t); await shot("0-empty");
  ok("Nothing uploaded: every row says “To upload”", (await page.locator(".state.upload").count()) === 4 && await page.getByText("Nothing to compare yet.").isVisible());
  await t.add(good); await page.getByText("These papers agree with each other.").waitFor(); await wait(600); await shot("1-matching");
  ok("Matching set: all good, no red, updates by itself", (await red(page)) === "" && !(await page.locator(".gap-days").count()) && (await page.locator(".bar").count()) === 4, JSON.stringify(await t.results()));
  ok("Matching set: doesn't promise a visa", await page.getByText("This doesn't mean your visa will be approved.").isVisible()); ok("Matching set: fits a phone, no errors", (await fits()) && !errors.length, errors.join().slice(0, 200));
}
async function onlyInsurance() {
  const t = await traveller(); await t.add({ ...good, insurance: [await insurance("18 May 2027"), "i.pdf"] }); const r = await t.results();
  ok("Only insurance dates wrong: insurance needs fixing, the rest are good", r.insurance === "fix" && Object.entries(r).every(([k, v]) => k === "insurance" || v === "good"), JSON.stringify(r));
  const { page, shot, fits, errors } = await open(t); await shot("2-insurance"); ok("19 and 20 May are red", (await red(page)) === "19,20" && !(await page.getByText("These papers agree").count()));
  await page.locator(".gap-days").click(); const card = page.locator('[data-item="insurance"]'); await wait(700);
  ok("Tapping goes to the fix, with both values and the official rule", await card.evaluate((e) => e === document.activeElement) && await card.getByText("10 May 2027 to 20 May 2027").isVisible() && await card.getByText("10 May 2027 to 18 May 2027").isVisible() && await card.getByText("cover the entire stay").isVisible() && (await card.getByRole("link", { name: /embassy/ }).getAttribute("target")) === "_blank");
  await card.getByRole("link", { name: "Open travel insurance" }).click(); await page.getByRole("button", { name: "Correct a detail" }).click(); await page.getByLabel("Cover ends").fill("2027-05-20"); await page.getByRole("button", { name: "These details are right" }).click(); await page.locator(".mark.unsure").waitFor();
  await page.goto(url + "/#/timeline"); await page.getByText("1 thing we're not sure about").waitFor(); await wait(2200); await shot("3-corrected"); ok("Typed correction: red clears by itself, result is “Not sure”, not “Good”", (await red(page)) === "" && !(await page.locator(".gap-days").count()) && (await t.results()).insurance === "unsure");
  await t.add({ insurance: [await insurance("20 May 2027"), "new.pdf"] }); await page.getByText("These papers agree with each other.").waitFor(); ok("New policy uploaded: everything agrees", (await t.results()).insurance === "good"); ok("Insurance journey: fits a phone, no errors", (await fits()) && !errors.length, errors.join().slice(0, 200));
}
async function manyProblems() {
  const t = await traveller(); await t.add({ passport: good.passport, insurance: [await insurance("20 May 2027", "20,000"), "i.pdf"], letter: [await letter("12 May 2027", "20 May 2027"), "l.pdf"], hotel: [await hotels(), "h.pdf"], flight: [await flightFor("Rohan Samplepur"), "f.pdf"] });
  const r = await t.results(); ok("Low cover and letter dates need fixing; hotel gap and other name are not sure", r.insurance === "fix" && r.letter === "fix" && r.hotel === "unsure" && r.flight === "unsure", JSON.stringify(r));
  const { page, shot, fits } = await open(t); await shot("4-many"); const levels = await page.locator(".fix-it .badge").allTextContents();
  ok("Most serious first", levels.join() === "!Needs fixing,!Needs fixing,?Not sure,?Not sure", levels.join()); ok("The letter's missing days are red, the hotel gap is marked “?”", (await red(page)) === "10,11" && (await page.locator(".gap-days.unsure").count()) === 1);
  const badge = async (p) => { await p.goto(url + "/#/"); await p.locator(".rows a", { hasText: "Your trip timeline" }).getByText("2 to fix").waitFor(); }; ok("Many problems: fits a phone", await fits()); await badge(page); await shot("5-checklist"); ok("Checklist shows “2 to fix”", true);
  const small = await open(t, { viewport: { width: 320, height: 640 } }); await small.shot("6-small"); ok("Fits a small phone", await small.fits()); const wide = await open(t, { viewport: { width: 1366, height: 768 } }); await wide.shot("7-laptop"); ok("Fits a laptop", await wide.fits());
}
async function expired() {
  const t = await traveller(); await t.add({ ...good, passport: [file("bad-expired-passport.jpg"), "p.jpg"] }); const { page, shot } = await open(t); await shot("8-expired");
  ok("Expired passport: first in the list, never “agree”", (await t.results()).passport === "fix" && (await page.locator(".fix-it").first().getAttribute("data-item")) === "passport" && !(await page.getByText("These papers agree").count()));
}
async function lengths() {
  const month = await traveller({ ...trip, returnDate: "2027-06-08" }); await month.add({ passport: good.passport, insurance: good.insurance }); const a = await open(month, { viewport: { width: 320, height: 640 } }); await a.shot("9-month"); const box = await a.page.locator(".gap-days").boundingBox();
  ok("A 30-day trip still fits a small phone, and red is tappable", (await a.fits()) && box.width >= 44, Math.round(box.width) + " wide"); const long = await traveller({ ...trip, returnDate: "2028-06-08" }); const b = await open(long); ok("A very long trip asks to check the dates", await b.page.getByText("too long to draw").isVisible());
}
await Promise.all([matching, onlyInsurance, manyProblems, expired, lengths].map((f) => f().catch((e) => ok(f.name + " stopped", false, String(e).slice(0, 500)))));
await browser.close(); await clean(everyone); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
