// The path before signing in: trip and checklist for anyone, sign-in only to upload. Made-up people and files only.
// Usage: node --env-file=.env.local tests/live/guest.mjs <files folder> <screenshot folder>   (needs `npm run dev` running)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api.js";
import { clean, signIn, storageItems } from "./people.mjs";
const [dir, shots] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(shots, { recursive: true });
const [fresh, returning, late] = await signIn(3), browser = await chromium.launch({ channel: "chrome" });
let failed = 0; const ok = (n, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${n} ${extra}`); };
const db = (p) => new ConvexHttpClient(process.env.CONVEX_URL, { auth: p.accessToken });
const TRIP = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-06-01", returnDate: "2027-06-09", adult: true, workStatus: "employed" };
async function open(options = devices["Pixel 7"]) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [], sent = []; page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("request", (r) => r.method() !== "GET" && sent.push(r.postData() ?? "")); page.on("websocket", (w) => w.on("framesent", (f) => sent.push(String(f.payload))));
  await page.goto(url); await page.getByRole("link", { name: "Try a sample" }).waitFor(); return { context, page, errors, sent };
}
async function trip(page, depart = "2027-05-10", back = "2027-05-20") {
  await page.getByRole("link", { name: "See my checklist without signing in" }).click();
  await page.getByLabel("Your nationality").selectOption("India"); await page.getByLabel("Country you live in").selectOption("India"); await page.getByLabel("Where are you going?").selectOption("Switzerland"); await page.getByLabel("Purpose of trip").selectOption("Tourism");
  await page.getByLabel("Yes", { exact: true }).check(); await page.getByLabel("Work status").selectOption("employed"); await page.getByLabel("Departure date").fill(depart); await page.getByLabel("Return date").fill(back);
  await page.getByRole("button", { name: "Show my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor();
}
const row = (page, t) => page.locator(".rows a").filter({ hasText: t }).first(), google = (page) => page.getByRole("button", { name: "Continue with Google" });
const come = async (page, p) => { await page.evaluate((items) => { for (const [k, v] of items) localStorage.setItem(k, v); }, storageItems(p)); await page.reload(); };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function newcomer() {
  const { context, page, errors, sent } = await open(), shot = (n) => page.screenshot({ path: join(shots, n + ".png"), fullPage: true }), wide = [], look = async (n) => { if (!(await fits(page))) wide.push(n); await shot(n); };
  ok("Front page: “Try a sample” is the one main button", (await page.locator(".primary").allTextContents()).join() === "Try a sample" && await google(page).isVisible()); await look("1-front");
  await trip(page); await look("2-checklist"); ok("Checklist shows without signing in", (await page.locator(".rows a").count()) > 5);
  await row(page, "Your trip timeline").click(); await page.getByRole("heading", { name: "Your trip timeline" }).waitFor(); await look("3-timeline"); await page.getByRole("link", { name: "‹ Back" }).click();
  await row(page, "Check this yourself").click(); await page.getByText("Sign in to tick them off").waitFor(); await look("4-yourself"); await page.getByRole("link", { name: "‹ Back" }).click();
  await page.getByRole("link", { name: "Change trip" }).click(); ok("The trip can be changed without signing in", (await page.getByLabel("Return date").inputValue()) === "2027-05-20"); await page.getByRole("button", { name: "Cancel" }).click();
  await row(page, "Travel insurance").click(); await page.getByRole("heading", { name: "Sign in to upload" }).waitFor(); await look("5-sign-in-to-upload");
  ok("Upload asks for sign-in, and there's no way to choose a file", (await page.locator("input[type=file]").count()) === 0 && (await page.locator(".primary").count()) === 1 && await page.locator(".made-up").isVisible());
  const about = () => sent.filter((s) => /2027-05-/.test(s)).length, before = about();
  const other = await context.newPage(); await other.goto(url + "/#/document/insurance"); await google(other).waitFor(); ok("A new tab doesn't show the trip", !/Change trip|Your checklist\n|Sign in to upload/.test((await other.locator("main").innerText()).replace(/How it works[\s\S]*/, "")) && await other.evaluate(() => sessionStorage.length === 0)); await other.close();
  // Google's page can't be automated, so this checks both ends: where it sends people back to, then the page with a made-up session.
  let asked; await page.route("https://accounts.google.com/**", (r) => { asked = new URL(r.request().url()); return r.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }); });
  await google(page).click(); await page.getByRole("heading", { name: "Google" }).waitFor();
  await page.goto(`${asked.searchParams.get("redirect_uri")}?error=access_denied&state=${encodeURIComponent(asked.searchParams.get("state"))}`); await page.getByText("Google sign-in didn't finish.").waitFor();
  ok("Coming back from Google lands on the same document, trip kept", new URL(page.url()).hash === "#/document/insurance" && await page.getByRole("heading", { name: "Sign in to upload" }).isVisible()); await look("6-cancelled");
  await come(page, fresh); await page.getByRole("button", { name: "Choose a file" }).waitFor(); await look("7-signed-in"); ok("After signing in: same document, ready to upload", await page.getByRole("heading", { name: "Travel insurance" }).isVisible());
  const saved = await db(fresh).query(api.applications.get, {}); ok("The trip is saved to the new account and cleared from the tab", saved?.departDate === "2027-05-10" && saved.returnDate === "2027-05-20" && (await page.evaluate(() => sessionStorage.getItem("trip"))) === null);
  ok("The trip was sent only after signing in", before === 0 && about() > 0, `(${before} before, ${about()} after)`);
  await page.locator("input[type=file]").setInputFiles(join(dir, "good-insurance.pdf")); await page.getByText("We read: insurance").waitFor({ timeout: 60000 }); ok("Uploading then works", true);
  const real = errors.filter((e) => !/401|WebSocket/.test(e)); ok("Fits a phone, no page errors", !wide.length && !real.length, [...wide, ...real].join(" | ").slice(0, 300));
}
async function comeback() {
  await db(returning).mutation(api.applications.saveTrip, { trip: TRIP }); const { page } = await open({ viewport: { width: 320, height: 640 } }); ok("Front page fits a small phone", await fits(page)); await trip(page); ok("Checklist fits a small phone", await fits(page));
  await come(page, returning); await page.getByText("we kept that one").waitFor(); await page.screenshot({ path: join(shots, "8-kept.png"), fullPage: true }); const t = await db(returning).query(api.applications.get, {});
  ok("An account's saved trip is never overwritten, and the page says so", t.departDate === "2027-06-01" && t.returnDate === "2027-06-09"); await page.reload(); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); ok("The message goes away next time", !(await page.getByText("we kept that one").count()));
}
async function passed() {
  const { page } = await open(); await trip(page); await page.evaluate(() => sessionStorage.setItem("trip", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("trip")), departDate: "2020-01-01" })));
  await come(page, late); await page.getByRole("heading", { name: "Tell us about your trip" }).waitFor(); ok("A trip that can't be saved goes back to the form, with the answers kept", (await page.getByLabel("Return date").inputValue()) === "2027-05-20" && !(await db(late).query(api.applications.get, {})));
}
async function server() {
  const site = process.env.CONVEX_SITE_URL ?? process.env.CONVEX_URL.replace(/:(\d+)$/, (_, p) => ":" + (Number(p) + 1)).replace(/\.cloud$/, ".site"), f = new FormData(); f.set("itemId", "passport"); f.append("files", new Blob(["made up"]), "a.txt");
  const r = await fetch(site + "/upload", { method: "POST", body: f }); ok("The server refuses an upload without sign-in", r.status === 401, `(${r.status})`);
}
for (const r of await Promise.allSettled([newcomer(), comeback(), passed(), server()])) if (r.status === "rejected") ok("Stopped", false, String(r.reason).slice(0, 600));
await browser.close(); await clean([fresh, returning, late].map((p) => p.userId)); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
