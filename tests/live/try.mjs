// Opens a Chrome window on this Mac, signed in as a made-up traveller with the trip 4 to 14 May 2027 and four matching papers.
// Closing the window deletes the made-up traveller. Usage: npm run try, or npm run test:1 to watch test 1 run by itself   (needs `npm run dev` running)
import { ConvexHttpClient } from "convex/browser";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { api } from "../../convex/_generated/api.js";
import { clean, signIn, storageItems } from "./people.mjs";
const url = "http://localhost:5173", dir = join(homedir(), "visa-checker-test-files/timeline"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const [p] = await signIn(1), db = new ConvexHttpClient(process.env.CONVEX_URL, { auth: p.accessToken });
let done = false; const finish = async () => { if (done) return; done = true; await clean([p.userId]); console.log("Window closed, made-up traveller deleted"); process.exit(0); };
process.on("SIGINT", finish); process.on("SIGTERM", finish);
try {
  await db.mutation(api.applications.saveTrip, { trip: { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-04", returnDate: "2027-05-14", adult: true, workStatus: "employed" } });
  await Promise.all([["passport", "1-passport.png"], ["letter", "2-leave-letter.pdf"], ["flight", "3-flight.pdf"], ["hotel", "4-hotel.pdf"]].map(async ([item, file]) => {
    const f = new FormData(); f.set("itemId", item); f.append("files", new Blob([readFileSync(join(dir, file))]), file); await fetch(process.env.CONVEX_SITE_URL + "/upload", { method: "POST", headers: { Authorization: "Bearer " + p.accessToken }, body: f });
    for (let i = 0; i < 90; i++) { const d = (await db.query(api.applications.get, {})).documents.find((x) => x.itemId === item); if (d?.status === "done") return; if (d?.status === "confirm") return await db.mutation(api.documents.confirm, { id: d._id, fields: d.fields }); await wait(600); }
  }));
  const b = await chromium.launch({ channel: "chrome", headless: false, args: ["--window-size=520,960"] }), c = await b.newContext({ viewport: null });
  await c.addInitScript((i) => { if (sessionStorage.getItem("try")) return; sessionStorage.setItem("try", "1"); for (const [k, v] of i) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, storageItems(p));
  const page = await c.newPage(); b.on("disconnected", finish); page.on("close", () => void b.close().catch(() => {}));
  await page.goto(url + "/#/document/insurance"); await page.getByRole("button", { name: "Choose a file" }).waitFor(); console.log("READY");
  if (process.argv.includes("--test1")) { // does test 1 by itself, slowly enough to watch, then leaves the window open
    try {
      await wait(1500); const chooser = page.waitForEvent("filechooser"); await page.getByRole("button", { name: "Choose a file" }).click(); await (await chooser).setFiles(join(dir, "5-insurance-ends-12-may.pdf"));
      await page.getByText("We read: insurance ends 12 May").waitFor({ timeout: 60000 }); await wait(2000);
      await page.getByText("Back", { exact: false }).first().click(); await page.getByRole("heading", { name: "Your checklist" }).waitFor(); await wait(1500);
      await page.locator('a[href="#/timeline"]').first().click(); await page.getByRole("heading", { name: "Your trip timeline" }).waitFor(); await wait(1000);
      const red = (await page.locator(".days .red").allTextContents()).join(" and "), pass = red === "13 and 14" && await page.getByText("1 thing to fix").isVisible();
      if (process.argv[3]) await page.screenshot({ path: process.argv[3], fullPage: true });
      console.log(`${pass ? "PASS" : "FAIL"}  Test 1: red days: ${red || "none"}`);
    } catch (e) { console.log("FAIL  Test 1 stopped:", String(e).slice(0, 300)); }
  }
} catch (e) { console.log("Couldn't open the window:", String(e).slice(0, 300)); await finish(); }
