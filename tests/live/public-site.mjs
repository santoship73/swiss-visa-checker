// Opens the public sample at phone size and uses it like a visitor. Usage: node tests/live/public-site.mjs <address> <screenshot folder>
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
const [url, out] = process.argv.slice(2), home = new URL(url).origin; mkdirSync(out, { recursive: true });
let failed = 0; const ok = (n, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${n} ${extra}`); };
const b = await chromium.launch({ channel: "chrome" });
await Promise.all([["Pixel 7", devices["Pixel 7"]], ["iPhone size", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ["Small phone", { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]].map(async ([name, d]) => {
  const c = await b.newContext(d), page = await c.newPage(), asked = [], errors = []; page.setDefaultTimeout(20000);
  page.on("request", (r) => asked.push(r.url())); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("websocket", (w) => asked.push(w.url()));
  try {
    const res = await page.goto(url); await page.getByRole("heading", { name: "Do these papers agree?" }).waitFor(); await page.waitForTimeout(1000); const red = async () => (await page.locator(".days .red").allTextContents()).join();
    ok(`${name}: opens and shows 13 and 14 May in red`, res.ok() && (await red()) === "13,14", await red()); await page.screenshot({ path: join(out, name.replace(" ", "-") + "-1.png"), fullPage: true });
    ok(`${name}: nothing runs off the side`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    ok(`${name}: no upload, sign-in or link into the app`, !(await page.locator("input[type=file], input[type=password], a[href^='#']").count()) && !(await page.getByText(/sign in|continue with google|choose a file/i).count()));
    await page.getByRole("button", { name: "See how to fix it" }).click(); await page.getByLabel("New insurance end date").fill("2027-05-14"); await page.getByText("These papers agree with each other.").waitFor(); ok(`${name}: trying the fix clears the red days`, (await red()) === ""); await page.screenshot({ path: join(out, name.replace(" ", "-") + "-2.png"), fullPage: true });
    for (const h of ["#/account", "#/document/passport", "#/trip"]) { await page.goto(url + h); await page.reload(); await page.getByRole("heading", { name: "Do these papers agree?" }).waitFor(); } ok(`${name}: other app addresses only show the sample`, true);
    ok(`${name}: talks only to its own address`, asked.every((u) => u.startsWith(home) || u.startsWith("data:")), [...new Set(asked.map((u) => new URL(u).origin))].join()); ok(`${name}: no errors`, !errors.length, errors.join().slice(0, 300));
  } catch (e) { ok(`${name} stopped`, false, String(e).slice(0, 300)); }
}));
await b.close(); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
