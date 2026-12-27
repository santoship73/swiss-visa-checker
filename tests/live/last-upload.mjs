// The owner's own tests for the insurance dates, through the app's normal upload page. Trip: 4 to 14 May 2027.
// Usage: node --env-file=.env.local tests/live/last-upload.mjs <screenshot folder> <trip files folder>
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { clean, signIn, storageItems } from "./people.mjs";
const [out, dir] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(out, { recursive: true });
let failed = 0; const ok = (n, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${n} ${extra}`); };
const people = await signIn(6), everyone = people.map((p) => p.userId), b = await chromium.launch({ channel: "chrome" });
/** A signed-in traveller with the trip saved, the page they upload on, and the timeline open next to it. */
async function traveller() {
  const c = await b.newContext(devices["Pixel 7"]), p = people.pop(), errors = []; await c.addInitScript((i) => { for (const [k, v] of i) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, storageItems(p));
  const page = await c.newPage(); page.setDefaultTimeout(30000); page.on("pageerror", (e) => errors.push(e.message)); await page.goto(url);
  for (const [l, v] of [["Your nationality", "India"], ["Country you live in", "India"], ["Where are you going?", "Switzerland"], ["Purpose of trip", "Tourism"]]) await page.getByLabel(l).selectOption(v);
  await page.getByLabel("Yes", { exact: true }).check(); await page.getByLabel("Work status").selectOption("employed"); await page.getByLabel("Departure date").fill("2027-05-04"); await page.getByLabel("Return date").fill("2027-05-14"); await page.getByRole("button", { name: "Show my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor();
  const watch = await c.newPage(); watch.setDefaultTimeout(30000); watch.on("pageerror", (e) => errors.push(e.message)); await watch.goto(url + "/#/timeline"); await watch.getByRole("heading", { name: "Your trip timeline" }).waitFor();
  const row = watch.locator(".paper", { hasText: "Insurance" });
  return { page, watch, row, errors,
    async upload(title, file) {
      await page.goto(url + "/#/"); await page.locator(".rows a", { hasText: title }).click();
      const chooser = page.waitForEvent("filechooser"); await page.getByRole("button", { name: /Choose a file|Upload a new version|Use a different file/ }).click(); await (await chooser).setFiles(join(dir, file));
      await page.getByText(/Uploading…|Reading your document/).first().waitFor(); await page.getByRole("heading", { name: "Is this what your document says?" }).or(page.locator(".mark")).first().waitFor({ timeout: 60000 });
      // The previous paper's page can show for a moment between "Uploading" and "Reading", so wait for this file's own result.
      const from = Date.now(); await page.getByText(file).first().waitFor({ timeout: 60000 }); await page.getByText(/Uploading…|Reading your document/).first().waitFor({ state: "hidden", timeout: 60000 });
      if (title === "Travel insurance") await row.getByText("Checking…").waitFor({ state: "hidden", timeout: 60000 }); if (Date.now() - from > 1000) console.log(`      (${file}: the old check would have looked ${Date.now() - from} ms too early)`); await watch.waitForTimeout(1500);
    },
    async four() { for (const [t, f] of [["Passport", "1-passport.png"], ["Introduction letter", "2-leave-letter.pdf"], ["Flight reservation", "3-flight.pdf"], ["Proof of accommodation", "4-hotel.pdf"]]) { await this.upload(t, f); if (t === "Passport") await page.getByRole("button", { name: "These details are right" }).click(); /* only the passport needs it */ await page.locator(".mark.good").waitFor(); } },
    red: async () => (await watch.locator(".days .red").allTextContents()).join(), covered: () => row.locator(".bar").count(), shot: (n) => watch.screenshot({ path: join(out, n + ".png"), fullPage: true }),
  };
}
const asks = async (t) => (await t.covered()) === 0 && (await t.red()) === "" && await t.row.getByText("Not sure").isVisible() && await t.watch.getByText("We're not sure which days your insurance covers.").isVisible() && await t.page.getByRole("heading", { name: "Is this what your document says?" }).isVisible();

async function test1and4() {
  const t = await traveller(); await t.four(); await t.upload("Travel insurance", "5-insurance-ends-12-may.pdf");
  ok("TEST 1: insurance ends 12 May: 13 and 14 May are red with no tap", (await t.red()) === "13,14" && await t.watch.getByText("1 thing to fix").isVisible() && await t.watch.getByText("The insurance doesn't cover 13 and 14 May.").isVisible(), await t.red());
  ok("TEST 1: it says what it read, with a Change button, on both pages", await t.row.getByText("We read: insurance ends 12 May").isVisible() && await t.page.getByText("We read: insurance ends 12 May").isVisible() && await t.page.getByRole("button", { name: "Change", exact: true }).isVisible()); await t.shot("1-red"); await t.page.screenshot({ path: join(out, "1-result.png"), fullPage: true });
  // Pretend 12 May was misread and the policy really says 14 May.
  await t.watch.getByRole("link", { name: "Change the insurance dates" }).click(); await t.watch.getByLabel("Cover ends").fill("2027-05-14"); await t.watch.getByRole("button", { name: "These details are right" }).click(); await t.watch.getByText("You told us: insurance ends 14 May").waitFor();
  ok("TEST 4: changed 12 to 14 May: red disappears by itself, back on the timeline", (await t.red()) === "" && (await t.covered()) === 1 && !(await t.row.locator(".gap-days").count())); ok("TEST 4: it stays “Not sure”, because typing can't prove a date", await t.row.getByText("Not sure").isVisible() && !(await t.watch.getByText("These papers agree").count())); await t.shot("4-changed");
  await t.watch.getByRole("link", { name: "Change the insurance dates" }).click(); await t.watch.getByLabel("Cover ends").fill("2027-05-13"); await t.watch.getByRole("button", { name: "These details are right" }).click(); await t.watch.getByText("You told us: insurance ends 13 May").waitFor(); ok("TEST 4: changed to 13 May: only 14 May is red", (await t.red()) === "14");
  ok("No page errors", !t.errors.length, t.errors.join().slice(0, 200));
}
async function test2() {
  const t = await traveller(); await t.four(); await t.upload("Travel insurance", "insurance-ends-14-may.pdf");
  ok("TEST 2: insurance ends 14 May: no red days, with no tap", (await t.red()) === "" && (await t.covered()) === 1 && await t.row.getByText("We read: insurance ends 14 May").isVisible() && await t.watch.getByText("These papers agree with each other.").isVisible()); await t.shot("2-clear");
}
async function test3() {
  const t = await traveller(); await t.upload("Travel insurance", "insurance-blurry-photo.jpg"); ok("TEST 3: blurry photo: “not sure”, no days covered, asks for the dates", await asks(t)); await t.shot("3-blurry"); await t.page.screenshot({ path: join(out, "3-asks.png"), fullPage: true });
  await t.page.getByRole("button", { name: "These details are right" }).click(); await t.page.locator(".mark.unsure").waitFor(); await t.watch.waitForTimeout(800); ok("Blurry photo, confirmed without typing dates: still not sure, nothing covered", (await t.covered()) === 0 && await t.row.getByText("Not sure").isVisible());
}
async function others() { // flight, hotel and leave letter: no tap when clear, "not sure" when not
  const t = await traveller(), line = (n) => t.watch.locator(".paper", { hasText: n }), bars = (n) => line(n).locator(".bar").count();
  for (const [title, n, file, says] of [["Introduction letter", "Leave letter", "letter-ends-12-may.pdf", "We read: letter says 4 to 12 May"], ["Flight reservation", "Flight", "flight-back-12-may.pdf", "We read: flights on 4 and 12 May"], ["Proof of accommodation", "Hotel", "hotel-until-12-may.pdf", "We read: hotel 4 to 12 May"]]) {
    await t.upload(title, file); await line(n).getByText(says).waitFor({ timeout: 8000 }).catch(() => {}); ok(`${n} with clear dates: no tap, shows what it read, not called good`, await line(n).getByText(says).isVisible() && (await bars(n)) > 0 && !(await t.page.getByRole("button", { name: "These details are right" }).count()) && !(await t.page.locator(".mark.good").count()), await line(n).innerText().then((x) => x.replace(/\s+/g, " ")));
  }
  ok("Leave letter ending 12 May: 13 and 14 May are red with no tap", (await t.red()) === "13,14", await t.red()); await t.shot("5-others");
  await t.watch.getByRole("link", { name: "Change the flight dates" }).click(); await t.watch.getByLabel("Flight back").fill("2027-05-14"); await t.watch.getByRole("button", { name: "These details are right" }).click(); await t.watch.getByText("You told us: flights on 4 and 14 May").waitFor(); ok("Changing the flight date updates the timeline", true);
  for (const [title, n, file] of [["Introduction letter", "Leave letter", "letter-two-dates.pdf"], ["Flight reservation", "Flight", "flight-one-way.pdf"], ["Proof of accommodation", "Hotel", "hotel-two-check-outs.pdf"], ["Proof of accommodation", "Hotel", "hotel-blurry-photo.jpg"]]) {
    await t.upload(title, file); await line(n).getByText("Not sure").waitFor({ timeout: 8000 }).catch(() => {}); ok(`${file}: “not sure”, nothing drawn, asks for the dates`, (await bars(n)) === 0 && await line(n).getByText("Not sure").isVisible() && await t.page.getByRole("heading", { name: "Is this what your document says?" }).isVisible());
  }
  ok("No page errors", !t.errors.length, t.errors.join().slice(0, 200));
}
async function unclear() {
  const t = await traveller(); for (const [f, n] of [["insurance-two-end-dates.pdf", "Two different end dates"], ["insurance-no-dates.pdf", "No dates"]]) { await t.upload("Travel insurance", f); ok(`${n}: “not sure”, no days covered, asks for the dates`, await asks(t)); }
  await t.upload("Travel insurance", "insurance-sharp-photo-ends-12-may.jpg"); ok("Sharp photo: read without asking", (await t.red()) === "13,14" && await t.row.getByText("We read: insurance ends 12 May").isVisible(), await t.row.innerText().then((x) => x.replace(/\s+/g, " ")));
}
async function soft() { // slightly blurry photos: either the right date or "not sure", never a wrong date
  const t = await traveller(); for (const n of [4, 5, 6, 8]) { await t.upload("Travel insurance", `insurance-soft-${n}.jpg`); const right = (await t.red()) === "13,14", sure = await asks(t); ok(`Slightly blurry photo ${n}: right date or “not sure”, never a wrong one`, right || sure, right ? "(read 12 May)" : sure ? "(not sure)" : await t.row.innerText()); }
}
await Promise.all([test1and4, test2, test3, others, unclear, soft].map((f) => f().catch((e) => ok(f.name + " stopped", false, String(e).slice(0, 500)))));
await b.close(); await clean(everyone); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
