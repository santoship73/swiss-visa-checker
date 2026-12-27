// The main flow: upload each paper on the normal page, then read the result and the reason. Trip: 4 to 14 May 2027.
// Usage: node --env-file=.env.local tests/live/main-flow.mjs <files folder> <passport file> <screenshot folder> [set 1 or 2]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { clean, signIn, storageItems } from "./people.mjs";
const [dir, passport, out] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173"; mkdirSync(out, { recursive: true });
// The passport goes first, because the other names are compared with it.
const SETS = {
  1: [["passport", "Passport", passport], ["letter", "Introduction letter", "1-introduction-letter.pdf"], ["payslips", "Salary slips", "2-salary-slips.pdf"], ["bank", "Bank statements", "3-bank-statement.pdf"], ["itr", "Income tax returns", "4-income-tax-returns.pdf"], ["hotel", "Proof of accommodation", "5-hotel-booking.jpg"]],
  2: [["passport", "Passport", passport], ["bank", "Bank statements", "1-bank-statement.pdf"], ["letter", "Introduction letter", "2-introduction-letter.jpg"], ["insurance", "Travel insurance", "3-travel-insurance.pdf"], ["flight", "Flight reservation", "5-flight-reservation.pdf"]],
};
const [p] = await signIn(1), b = await chromium.launch({ channel: "chrome" }), results = [];
try {
  const c = await b.newContext(devices["Pixel 7"]); await c.addInitScript((i) => { for (const [k, v] of i) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, storageItems(p));
  const page = await c.newPage(); page.setDefaultTimeout(30000); await page.goto(url);
  for (const [l, v] of [["Your nationality", "India"], ["Country you live in", "India"], ["Where are you going?", "Switzerland"], ["Purpose of trip", "Tourism"]]) await page.getByLabel(l).selectOption(v);
  await page.getByLabel("Yes", { exact: true }).check(); await page.getByLabel("Work status").selectOption("employed"); await page.getByLabel("Departure date").fill("2027-05-04"); await page.getByLabel("Return date").fill("2027-05-14"); await page.getByRole("button", { name: "Show my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor();
  for (const [id, title, file] of SETS[process.argv[5] ?? "1"]) {
    await page.goto(url + "/#/"); await page.locator(".rows a", { hasText: title }).first().click();
    const chooser = page.waitForEvent("filechooser"); await page.getByRole("button", { name: "Choose a file" }).click(); await (await chooser).setFiles(id === "passport" ? file : join(dir, file));
    const ask = page.getByRole("button", { name: "These details are right" }), mark = page.locator(".mark"); await ask.or(mark).first().waitFor({ timeout: 60000 }); const asked = await ask.isVisible();
    if (asked) { await page.screenshot({ path: join(out, id + "-details.png"), fullPage: true }); await ask.click(); } // taps without typing anything
    await mark.waitFor(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, id + ".png"), fullPage: true });
    results.push({ id, file, askedToConfirm: asked, result: (await mark.innerText()).replace(/\s+/g, " "), reasons: await page.locator(".note").allInnerTexts() });
  }
} finally { await b.close(); await clean([p.userId]); }
writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2)); for (const r of results) console.log(`${r.id}: ${r.result}${r.askedToConfirm ? " (asked to confirm)" : ""}\n${r.reasons.map((x) => "    " + x.replace(/\n+/g, " | ")).join("\n")}`);
