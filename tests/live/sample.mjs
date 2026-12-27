// "Try a sample" in Chrome at several sizes. Needs no accounts and no files.
// Usage: node tests/live/sample.mjs <screenshot folder>   (needs `npm run dev` running)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
const shots = process.argv[2], url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0; const ok = (n, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${n} ${extra}`); };
async function look(name, options) {
  const page = await (await browser.newContext(options)).newPage(), errors = [], sent = []; page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
  const shot = (n) => page.screenshot({ path: join(shots, `${name}-${n}.png`), fullPage: true }), fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await page.goto(url); await page.getByRole("link", { name: "Try a sample" }).click(); await page.getByRole("heading", { name: "Do these papers agree?" }).waitFor();
  const moving = await page.evaluate(() => document.getAnimations().length);
  ok(`${name}: ${options.reducedMotion ? "nothing moves when motion is off" : "bars slide in"}`, options.reducedMotion ? moving === 0 : moving >= 4, `(${moving} moving)`);
  if (!options.reducedMotion) { await page.waitForTimeout(350); await shot("0-sliding"); }
  await page.waitForTimeout(options.reducedMotion ? 200 : 4800); await shot("1-problem");
  const red = page.locator(".gap-days"), box = await red.boundingBox();
  ok(`${name}: 13 and 14 May are red, with “Needs fixing”`, (await red.count()) === 1 && (await page.locator(".days .red").allTextContents()).join() === "13,14" && await page.getByText("Needs fixing: 13 and 14 May").isVisible());
  ok(`${name}: the red days are big enough to tap`, box.width >= 44 && box.height >= 44, `${Math.round(box.width)} x ${Math.round(box.height)}`);
  const cut = await page.locator(".bar").evaluateAll((b) => b.filter((x) => x.scrollWidth > x.clientWidth).length); ok(`${name}: bar words aren't cut off`, cut === 0);
  await red.click(); const panel = page.locator(".fix-it"); await panel.waitFor(); await page.waitForTimeout(600); await shot("2-fix");
  ok(`${name}: tapping shows both dates, the rule and its source`, await panel.getByText("4 May 2027 to 14 May 2027").isVisible() && await panel.getByText("4 May 2027 to 12 May 2027").isVisible() && await panel.getByText("Covers the entire stay").isVisible() && (await panel.getByRole("link").getAttribute("target")) === "_blank");
  const date = page.getByLabel("New insurance end date");
  await date.fill("2027-05-13"); ok(`${name}: 13 May leaves only 14 May red`, (await page.locator(".days .red").allTextContents()).join() === "14");
  await date.fill(""); await page.getByText("We can't read when the insurance ends").waitFor(); ok(`${name}: an empty date is never “Good”`, await page.locator(".rows li", { hasText: "Insurance" }).getByText("Not sure").isVisible());
  await date.fill("2027-05-14"); await page.getByText("These papers agree with each other.").waitFor(); ok(`${name}: the full insurance bar shows straight away`, (await page.locator(".bar").count()) === 4 && (await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest(".calendar")).length)) === 0); await shot("3-fixed");
  ok(`${name}: 14 May clears the red by itself`, !(await red.count()) && !(await page.locator(".days .red").count()) && !(await page.locator(".sample").getByText("Needs fixing").count()));
  ok(`${name}: fits the screen, no errors, nothing sent`, (await fits()) && !errors.length && !sent.length, [...errors, ...sent].join(" | ").slice(0, 200));
  await page.getByRole("link", { name: "Check your own papers" }).click(); await page.getByRole("button", { name: "Continue with Google" }).waitFor(); ok(`${name}: own papers still need Google sign-in`, await page.getByRole("button", { name: "Continue with Google" }).isVisible() && !(await page.locator("input[type=file]").count()));
}
const runs = { phone: devices["Pixel 7"], "small-phone": { viewport: { width: 320, height: 640 } }, laptop: { viewport: { width: 1366, height: 768 } }, "no-motion": { ...devices["Pixel 7"], reducedMotion: "reduce" } };
await Promise.all(Object.entries(runs).map(([n, o]) => look(n, o).catch((e) => ok(n + " stopped", false, String(e).slice(0, 400)))));
await browser.close(); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
