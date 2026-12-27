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
  // Slowed right down, so the very first moments can be looked at.
  const slow = await page.context().newCDPSession(page), speed = (playbackRate) => slow.send("Animation.setPlaybackRate", { playbackRate }); await slow.send("Animation.enable"); await page.goto(url); await speed(0.02);
  await page.getByRole("link", { name: "Try a sample" }).click(); await page.getByRole("heading", { name: "Do these papers agree?" }).waitFor();
  const { moving, ends } = await page.evaluate(() => { const a = document.getAnimations(); return { moving: a.length, ends: Math.max(0, ...a.map((x) => x.effect.getComputedTiming().endTime)) }; });
  ok(`${name}: ${options.reducedMotion ? "nothing moves when motion is off" : "the movement is over within a second"}`, options.reducedMotion ? moving === 0 : moving >= 4 && ends <= 1000, `(${moving} moving, ${ends} ms)`);
  // Each frame must already show every bar at its real length, and the red days.
  const whole = () => page.evaluate(() => { const t = document.querySelector(".track").getBoundingClientRect().width, w = [...document.querySelectorAll(".bar")].map((b) => b.getBoundingClientRect().width / t), g = document.querySelector(".gap-days"); return w.length === 4 && w.filter((x) => x > 0.99).length === 3 && Math.abs(w.find((x) => x < 0.99) - 9 / 11) < 0.01 && getComputedStyle(g).opacity === "1" && [...document.querySelectorAll(".bar")].every((b) => +getComputedStyle(b).opacity >= 0.5); });
  const frames = []; for (let i = 0; i < 5; i++) { frames.push(await whole()); if (i === 1 && !options.reducedMotion) await shot("0-first-moment"); await page.waitForTimeout(120); } ok(`${name}: never looks half-drawn`, frames.every(Boolean), frames.join());
  await speed(1); await page.waitForTimeout(900); await shot("1-problem");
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
  ok(`${name}: after the fix, “What to do” becomes “Fixed ✓”`, await panel.getByText("Fixed ✓. Your papers now agree.").isVisible() && !(await panel.getByText("What to do").count()));
  await page.getByText("Why insurance is good").click(); ok(`${name}: a good paper says what was checked, and what to check yourself`, await page.getByText("The insurer, Bajaj Allianz, is on the embassy's approved list").isVisible() && await page.getByText("Your age is within the limit").isVisible()); await shot("4-why-good"); ok(`${name}: one main button at most`, (await page.locator(".primary:visible").count()) <= 1);
  ok(`${name}: fits the screen, no errors, nothing sent`, (await fits()) && !errors.length && !sent.length, [...errors, ...sent].join(" | ").slice(0, 200));
  await page.getByRole("link", { name: "Check your own papers" }).click(); await page.getByRole("button", { name: "Continue with Google" }).waitFor(); ok(`${name}: own papers still need Google sign-in`, await page.getByRole("button", { name: "Continue with Google" }).isVisible() && !(await page.locator("input[type=file]").count()));
}
const runs = { phone: devices["Pixel 7"], "small-phone": { viewport: { width: 320, height: 640 } }, laptop: { viewport: { width: 1366, height: 768 } }, "no-motion": { ...devices["Pixel 7"], reducedMotion: "reduce" } };
await Promise.all(Object.entries(runs).map(([n, o]) => look(n, o).catch((e) => ok(n + " stopped", false, String(e).slice(0, 400)))));
await browser.close(); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
