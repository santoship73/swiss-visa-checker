// Walks through the website in Chrome at phone, tablet and laptop sizes, with made-up files only.
// Usage: node --env-file=.env.local tests/live/website.mjs <files folder> <screenshot folder>   (needs `npm run dev` running)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { clean, signIn, storageItems } from "./people.mjs";
const [dir, shots] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173";
const pool = await signIn(4, false), everyone = pool.map((p) => p.userId);
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0;
const ok = (name, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name} ${extra}`); };
async function open(options) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const person = pool.pop();
  // Google's own page can't be automated, so a made-up person's session is put in the browser instead.
  await context.addInitScript((items) => { if (sessionStorage.getItem("test-in")) return; sessionStorage.setItem("test-in", "1"); for (const [k, v] of items) localStorage.setItem(k, v); }, storageItems(person));
  await page.goto(url); await page.getByLabel("Your nationality").waitFor();
  return { page, errors, context, person };
}
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
async function trip(page, { work = "employed", why = "Tourism" } = {}) {
  await page.getByLabel("Your nationality").selectOption("India"); await page.getByLabel("Country you live in").selectOption("India");
  await page.getByLabel("Where are you going?").selectOption("Switzerland"); await page.getByLabel("Purpose of trip").selectOption(why);
  if (why !== "Tourism") return;
  await page.getByLabel("Yes", { exact: true }).check(); await page.getByLabel("Work status").selectOption(work);
  await page.getByLabel("Departure date").fill("2027-05-10"); await page.getByLabel("Return date").fill("2027-05-20");
}
const shot = (page, name, fullPage = true) => page.screenshot({ path: join(shots, name + ".png"), fullPage });
const row = (page, title) => page.locator(".rows a").filter({ hasText: title });
const home = async (page) => { await page.goto(url + "/#/"); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); };
const openDoc = async (page, title) => { await home(page); await row(page, title).click(); };
const send = (page, file) => page.locator("input[type=file]").setInputFiles(join(dir, file));
const right = (page) => page.getByRole("button", { name: "These details are right" });
const asks = (page) => page.getByRole("heading", { name: "Is this what your document says?" }).waitFor({ timeout: 60000 });

async function phone() {
  const { page, errors, context } = await open(devices["Pixel 7"]);
  const wide = []; const crowded = [], stepless = []; const check = async (name) => { if (!(await fits(page))) wide.push(name); if ((await page.locator(".primary:visible").count()) > 1) crowded.push(name); if (!/yourself/.test(name) && !(await page.locator(".step").count())) stepless.push(name); await shot(page, "phone-" + name); };
  const choices = (l) => page.getByLabel(l).locator("option:not([disabled])").allTextContents(); ok("Only India and Switzerland can be chosen, and more are coming soon", (await choices("Your nationality")).join() === "India" && (await choices("Country you live in")).join() === "India" && (await choices("Where are you going?")).join() === "Switzerland" && await page.getByText("More countries are coming soon.").isVisible());
  await trip(page, { why: "Business" }); await page.getByRole("button", { name: "Show my checklist" }).click();
  await page.getByRole("heading", { name: "We don't cover this trip yet" }).waitFor(); await check("3-not-supported");
  ok("E1 unsupported route says so before any upload", !(await page.locator("input[type=file]").count()));
  await page.getByRole("button", { name: "Change my answers" }).click(); ok("Answers are kept after going back", (await page.getByLabel("Purpose of trip").inputValue()) === "Business");
  await trip(page); await page.getByLabel("No", { exact: true }).check(); await page.getByRole("button", { name: "Show my checklist" }).click();
  await page.getByRole("heading", { name: "We don't cover children's applications yet" }).waitFor(); ok("E7 children aren't supported yet", true);
  await page.getByRole("button", { name: "Change my answers" }).click(); await trip(page); await check("2-trip");
  await page.getByRole("button", { name: "Show my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); await check("4-checklist-empty");
  ok("Source link and date checked are shown", await page.getByRole("link", { name: "official Swiss visa checklist" }).isVisible() && await page.getByText("We checked it on").isVisible());
  await page.getByRole("link", { name: "Upload passport" }).click(); await page.getByText("We're not an official visa service.").waitFor(); await check("5-before-you-upload");
  ok("No upload is possible before “I understand”", !(await page.locator("input[type=file]").count()));
  await page.getByRole("button", { name: "Not now" }).click(); await row(page, "Travel insurance").click(); await page.getByText("We're not an official visa service.").waitFor(); ok("“Not now” doesn't count as accepting", true);
  await page.getByRole("button", { name: "I understand" }).click(); await page.getByRole("button", { name: "Choose a file" }).waitFor(); await check("6-add");
  await openDoc(page, "Passport");
  const chooser = page.waitForEvent("filechooser"); await page.getByRole("button", { name: "Choose a file" }).click(); await (await chooser).setFiles(join(dir, "good-passport.jpg"));
  await page.getByText("Reading your document").waitFor(); await check("6-reading"); await page.reload(); // D17: refresh in the middle
  await asks(page); await check("7-details"); ok("D17 page refreshed while checking: work is still there", true);
  await right(page).click(); await page.getByText("This one's ready.").waitFor(); await check("8-good"); ok("Correct passport shows Good", await page.locator(".mark.good").isVisible());
  ok("Good says what was checked, and what to check yourself", await page.getByText("within the last 10 years", { exact: false }).first().isVisible() && await page.getByText("It's an Indian passport").isVisible() && await page.getByText("It has at least two blank pages.").isVisible());
  await openDoc(page, "Travel insurance"); await send(page, "d8-two-ways.pdf"); await page.getByText("can be read two ways").waitFor({ timeout: 60000 }); await check("7-two-dates");
  ok("D8 page asks which date is right, and the button waits", await right(page).isDisabled());
  await page.getByLabel("3 Apr 2027").check(); await right(page).click(); await page.getByText("This one's ready.").waitFor(); ok("D8 choosing the date finishes the check", true);
  await openDoc(page, "Bank statements"); await send(page, "bad-missing-page-bank.pdf"); await asks(page); await right(page).click();
  await page.getByText("Page 2 of 3 is missing.").waitFor(); await check("8-needs-fixing"); ok("Missing page shows Needs fixing, with the reason", await page.locator(".mark.fix").isVisible());
  await page.getByRole("button", { name: "Correct a detail" }).click(); await page.getByLabel("Closing balance").fill("999999"); await right(page).click(); await page.getByText("Let's fix this one.").waitFor();
  await page.getByText("Details we read").click(); ok("D9 a detail can be corrected, and both values show", await page.getByText("you corrected this").isVisible());
  await openDoc(page, "Flight reservation"); await send(page, "d5-program.pdf"); await page.getByRole("alert").waitFor(); await check("6-refused"); ok("D5 a renamed program is refused on the page", await page.getByRole("alert").getByText("isn't a file we can read").isVisible());
  await openDoc(page, "Proof of accommodation"); await page.getByRole("button", { name: "Choose a file" }).waitFor(); await context.setOffline(true); await send(page, "good-hotel.pdf");
  await page.getByText("nothing was saved").waitFor({ timeout: 20000 }); ok("Offline message shows", await page.getByText("You're offline.").isVisible()); await context.setOffline(false);
  await send(page, "good-hotel.pdf"); await page.getByText("We read: hotel").waitFor({ timeout: 60000 }); /* clear dates need no confirming */ ok("D17 upload while offline: clear message, then retry works", true);
  await openDoc(page, "Introduction letter"); await page.getByRole("button", { name: "Doesn't apply to me" }).click(); await page.locator(".mark.unsure").waitFor(); await check("8-not-sure"); ok("E9 “Doesn't apply to me” becomes Not sure", true);
  await home(page); await row(page, "Check this yourself").click(); await page.getByLabel("It has at least two blank pages.").click(); await page.waitForTimeout(800); await page.reload(); await page.getByLabel("It has at least two blank pages.").waitFor(); await check("9-yourself"); ok("“Check this yourself” ticks are saved", await page.getByLabel("It has at least two blank pages.").isChecked());
  await page.getByRole("link", { name: "Back to my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); await check("4-checklist-busy"); ok("Next step suggests the most serious problem", await page.getByRole("link", { name: "Fix bank statements" }).isVisible());
  await page.goBack(); ok("The browser's Back button works", await page.getByRole("heading", { name: "Check this yourself", level: 1 }).isVisible());
  await home(page); await page.getByRole("link", { name: "Change trip" }).click(); await page.getByLabel("Return date").fill("2031-06-20");
  ok("E10 warns before checking again", await page.getByText("Saving checks all your documents again.").isVisible());
  await page.getByRole("button", { name: "Save and check again" }).click(); await row(page, "Passport").getByText("Needs fixing").waitFor(); ok("E10 passport is checked again against the new dates", true);
  ok("Phone: nothing runs off the side on any screen", !wide.length, wide.join(", "));
  ok("One main button at most on every screen", !crowded.length, crowded.join()); ok("Every main-path screen says “Step X of 5”", !stepless.length, stepless.join());
  const real = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|415|WebSocket/.test(e)); ok("Phone: no page errors", !real.length, real.join(" | ").slice(0, 300));
}
async function size(name, viewport) {
  const { page, errors } = await open({ viewport }); await trip(page, { work: "self-employed" });
  await page.getByRole("button", { name: "Show my checklist" }).click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); const list = await fits(page); await shot(page, name, false);
  await row(page, "Travel insurance").click(); await page.getByRole("button", { name: "I understand" }).click(); await page.getByRole("button", { name: "Choose a file" }).waitFor();
  ok(`${name}: fits and has no errors`, list && (await fits(page)) && !errors.length, errors.join(" | ").slice(0, 200));
}
const runs = await Promise.allSettled([phone(), size("tablet", { width: 820, height: 1180 }), size("laptop", { width: 1366, height: 768 }), size("small-phone", { width: 320, height: 640 })]);
for (const r of runs) if (r.status === "rejected") ok("Walkthrough stopped", false, String(r.reason).slice(0, 700));
await browser.close();
await clean(everyone);
console.log(failed ? `${failed} failed` : "All passed");
process.exit(failed ? 1 : 0);
