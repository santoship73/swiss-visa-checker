// Part 2 privacy cases on the real website and server, with made-up people and files.
// Usage: node --env-file=.env.local tests/live/private.mjs <files folder> <screenshot folder>
import { ConvexHttpClient } from "convex/browser";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";
import { api } from "../../convex/_generated/api.js";
import { clean, run, signIn, storageItems } from "./people.mjs";
const [dir, shots] = process.argv.slice(2), url = process.env.APP_URL ?? "http://localhost:5173", site = process.env.CONVEX_SITE_URL;
mkdirSync(shots, { recursive: true });
const trip = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-10", returnDate: "2027-05-20", adult: true, workStatus: "employed" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, extra = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name} ${extra}`); };
const people = await signIn(12), everyone = people.map((p) => p.userId), browser = await chromium.launch({ channel: "chrome" });
const client = (p) => new ConvexHttpClient(process.env.CONVEX_URL, p ? { auth: p.accessToken } : {});
async function upload(p, item, file, token = p?.accessToken) {
  const f = new FormData(); f.set("itemId", item); f.append("files", new Blob([readFileSync(join(dir, file))]), file);
  const r = await fetch(site + "/upload", { method: "POST", headers: token ? { Authorization: "Bearer " + token } : {}, body: f }); return { status: r.status, ...(await r.json()) };
}
const docs = async (p) => (await client(p).query(api.applications.get, {}))?.documents ?? [];
async function start() { const p = people.pop(); await client(p).mutation(api.applications.saveTrip, { trip }); return p; }
async function settled(p) { for (let i = 0; i < 90; i++) { const d = await docs(p); if (d.length && d.every((x) => x.status !== "checking")) return d; await wait(700); } throw new Error("stuck"); }
async function refused(f) { try { await f(); return false; } catch { return true; } }
async function browse(p, options = devices["Pixel 7"]) {
  const context = await browser.newContext(options), page = await context.newPage(); page.setDefaultTimeout(15000);
  await context.addInitScript((items) => { if (sessionStorage.getItem("test-in")) return; sessionStorage.setItem("test-in", "1"); for (const [k, v] of items) localStorage.setItem(k, v); }, p ? storageItems(p) : []);
  await page.goto(url); if (p) await page.getByRole("heading", { name: "Your checklist" }).waitFor();
  return { page, context };
}
const shot = (page, n) => page.screenshot({ path: join(shots, n + ".png"), fullPage: true });
const welcome = (page) => page.getByRole("button", { name: "Continue with Google" }).waitFor();

async function strangers() {
  const a = await start(), b = await start(), { id } = await upload(a, "insurance", "good-insurance.pdf"), storageIds = await run("storageIds", { id });
  await settled(a);
  ok("P1 B can't see, confirm or delete A's document", (await docs(b)).length === 0 && await refused(() => client(b).mutation(api.documents.confirm, { id, fields: {} })) && await refused(() => client(b).mutation(api.documents.remove, { id })));
  const { page } = await browse(b); await page.goto(`${url}/#/document/${id}`); await wait(800); ok("P1 A's document link shows B only B's own checklist", await page.getByRole("heading", { name: "Your checklist" }).isVisible());
  // The public site answers unknown addresses with its own front page, so what comes back is compared, not just the number.
  const file = readFileSync(join(dir, "good-insurance.pdf")), home = await fetch(site + "/"), front = home.ok ? Buffer.from(await home.arrayBuffer()) : null;
  const tries = await Promise.all(storageIds.flatMap((s) => [`${process.env.CONVEX_URL}/api/storage/${s}`, `${site}/${s}`, `${site}/getImage?storageId=${s}`]).map(async (u) => { const r = await fetch(u), x = Buffer.from(await r.arrayBuffer()); return x.equals(file) || x.includes("%PDF") || x.includes("VERMATEST") ? "THE FILE" : r.status !== 200 ? String(r.status) : front && x.equals(front) ? "front page" : "200 with something else"; }));
  ok("P2 opening a file by its id without signing in is refused", tries.length === 3 && tries.every((x) => x === "front page" || /^4\d\d$/.test(x)), tries.join(","));
  const none = await upload(null, "bank", "good-bank.pdf"), fake = await upload(null, "bank", "good-bank.pdf", "made.up.token");
  ok("P2 uploading without signing in, or with a made-up token, is refused", none.status === 401 && fake.status === 401, `${none.status}, ${fake.status}`);
  ok("P2 signed-out visitor gets nothing", (await client().query(api.applications.get, {})) === null);
}
async function signOut() {
  const p = await start(); await upload(p, "insurance", "good-insurance.pdf"); await settled(p);
  const { page } = await browse(p); await page.getByRole("link", { name: "Travel insurance" }).first().click(); await wait(400);
  await page.getByRole("link", { name: "Your account" }).click(); await page.getByRole("button", { name: "Sign out" }).waitFor(); await shot(page, "11-account");
  await page.getByRole("button", { name: "Sign out" }).click(); await welcome(page); await page.getByText("You're signed out.").waitFor(); await shot(page, "1-signed-out");
  await wait(500); const seen = [];
  for (let i = 0; i < 4; i++) { await page.goBack({ timeout: 4000 }).catch(() => null); await wait(700); seen.push(await page.locator("body").innerText().catch(() => "")); }
  // "Your checklist" is also a step on the public front page, so this looks for the person's own trip, file, results and account.
  ok("P3 Back button after signing out shows nothing private", seen[0].trim() && seen.every((t) => !/Travel insurance|good-insurance|Change trip|documents are good|Your account|Sign out\b|(10|20) May|@example/.test(t)), seen.map((t) => t.slice(0, 60).replace(/\s+/g, " ")).join(" | "));
  ok("P3 the old session no longer works", (await client(p).query(api.applications.get, {})) === null);
  await page.goto(url); await welcome(page); const kept = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k !== "test-in"));
  ok("P3 nothing private is left in the browser", !kept.some((k) => /JWT|RefreshToken/.test(k)), "kept: " + (kept.join(", ") || "nothing"));
}
async function links() { // two accounts, and every kind of direct link, before and after signing out
  const a = await start(), b = await start(), { id } = await upload(a, "insurance", "good-insurance.pdf"), storageIds = await run("storageIds", { id }); await settled(a);
  const tries = (token) => Promise.all(storageIds.flatMap((s) => [`${process.env.CONVEX_URL}/api/storage/${s}`, `${process.env.CONVEX_URL}/api/storage/${id}`, `${site}/${s}`, `${site}/upload/${s}`, `${site}/api/storage/${s}`]).map(async (u) => { const r = await fetch(u, { headers: token ? { Authorization: "Bearer " + token } : {} }), x = await r.text(); return x.includes("%PDF") || /VERMATEST/i.test(x); })).then((l) => l.some(Boolean));
  const A = await browse(a), B = await browse(b), text = (p) => p.locator("body").innerText();
  await A.page.goto(url + "/#/document/insurance"); await A.page.getByText("Your file: good-insurance.pdf").waitFor(); ok("P1 the owner can see their own document", true);
  const seen = []; for (const l of ["insurance", id, storageIds[0]]) { await B.page.goto(`${url}/#/document/${l}`); await B.page.reload(); await wait(1200); seen.push(await text(B.page)); }
  ok("P1 another signed-in account sees nothing through any link", !seen.some((x) => /good-insurance|vermatest|Your file/i.test(x)) && !(await tries(b.accessToken)));
  await A.page.goto(url + "/#/account"); await A.page.getByRole("button", { name: "Sign out" }).click(); await welcome(A.page); const after = [];
  for (const l of ["insurance", id]) { await A.page.goto(`${url}/#/document/${l}`); await A.page.reload(); await welcome(A.page); after.push(await text(A.page)); }
  ok("P3 after signing out, the owner's own links show nothing", !after.some((x) => /good-insurance|vermatest|Your file/i.test(x)) && !(await tries(a.accessToken)) && !(await tries()));
  ok("P3 after signing out, the old session can't read, change, delete or upload", (await client(a).query(api.applications.get, {})) === null && await refused(() => client(a).mutation(api.documents.confirm, { id, fields: {} })) && await refused(() => client(a).mutation(api.documents.remove, { id })) && (await upload(a, "bank", "good-bank.pdf")).status === 401);
  const again = await run("signIn", { name: "again-links", userId: a.userId }); ok("Signing back in shows the document again", (await docs(again)).length === 1);
}
async function sessionEnds() {
  const p = await start(), { page } = await browse(p); await upload(p, "insurance", "good-insurance.pdf"); await settled(p);
  await page.goto(url + "/#/document/bank"); await page.getByRole("button", { name: "Choose a file" }).waitFor();
  await page.route("**/upload", async (r) => { await client(p).mutation(api.auth.signOut, { refreshToken: await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.includes("RefreshToken")) ?? "") ?? "") }); await r.continue(); });
  await page.locator("input[type=file]").setInputFiles(join(dir, "good-bank.pdf"));
  await page.getByText("Please sign in again. Your earlier work is still here.").waitFor(); await welcome(page); await shot(page, "1-session-ended");
  ok("P4 session ends during an upload: asks to sign in again", true);
  const again = await run("signIn", { name: "again", userId: p.userId });
  const d = await docs(again); ok("P4 earlier work is still there, and nothing half-saved", d.length === 1 && d[0].itemId === "insurance");
}
async function google() {
  const { page } = await browse(null); await welcome(page); await shot(page, "1-welcome");
  let asked; await page.route("https://accounts.google.com/**", (r) => { asked = new URL(r.request().url()); return r.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }); });
  await page.getByRole("button", { name: "Continue with Google" }).click(); await page.getByRole("heading", { name: "Google" }).waitFor();
  ok("Google is asked only for name and email", /^[\w ]*$/.test(asked.searchParams.get("scope")) && !/drive|gmail|calendar/.test(asked.searchParams.get("scope")), asked.searchParams.get("scope"));
  console.log("      return address:", asked.searchParams.get("redirect_uri"));
  await page.goto(`${asked.searchParams.get("redirect_uri")}?error=access_denied&state=${encodeURIComponent(asked.searchParams.get("state"))}`);
  await page.getByText("Google sign-in didn't finish. Nothing was saved.").waitFor(); await shot(page, "1-cancelled");
  ok("P5 cancelled at Google: clear message, can try again", await page.getByRole("button", { name: "Continue with Google" }).isEnabled());
  await page.goto(`${site}/oauth/google/callback?code=made-up&state=made-up`); await wait(800); ok("P5 a made-up Google reply doesn't sign anyone in", !/checklist/i.test(await page.locator("body").innerText()));
}
async function deleting() {
  const p = await start(), { id } = await upload(p, "passport", "good-passport.jpg"), storageIds = await run("storageIds", { id });
  await client(p).mutation(api.documents.remove, { id }); await wait(20000);
  const left = await run("left", { id, storageIds }); ok("P7 deleted while being checked: nothing comes back", !left.document && !left.texts && !left.files && !(await docs(p)).length, JSON.stringify(left));
}
async function account() {
  const p = await start(), files = []; for (const [i, f] of [["insurance", "good-insurance.pdf"], ["flight", "good-flight.pdf"]]) { const { id } = await upload(p, i, f); files.push({ id, storageIds: await run("storageIds", { id }) }); }
  await settled(p); await client(p).mutation(api.documents.confirm, { id: files[0].id, fields: (await docs(p)).find((d) => d._id === files[0].id).fields });
  const second = await run("signIn", { name: "laptop", userId: p.userId }), [phone, laptop] = await Promise.all([browse(p), browse(second, { viewport: { width: 1366, height: 768 } })]);
  await phone.page.goto(url + "/#/document/insurance"); await phone.page.getByText("Deletes automatically on").waitFor(); await shot(phone.page, "8-delete-date");
  await phone.page.getByRole("button", { name: "Delete this document" }).click(); await shot(phone.page, "8-are-you-sure"); await phone.page.getByRole("button", { name: "Yes, delete it" }).click(); await phone.page.getByRole("button", { name: "Choose a file" }).waitFor();
  const one = await run("left", files[0]); ok("Deleting one document removes its file, text and result", !one.document && !one.texts && !one.files);
  await laptop.page.locator(".rows a").filter({ hasText: "Travel insurance" }).filter({ hasText: "To upload" }).waitFor(); ok("P9 the laptop shows the change made on the phone", true);
  await phone.page.goto(url + "/#/account"); await phone.page.getByRole("button", { name: "Delete my account" }).click(); await shot(phone.page, "11-are-you-sure"); await phone.page.getByRole("button", { name: "Yes, delete my account" }).click();
  await phone.page.getByText("Your account and documents have been deleted.").waitFor(); await shot(phone.page, "1-deleted"); await welcome(laptop.page);
  const rest = await run("left", files[1]); ok("P8 account deleted: files, text and results are gone, and the laptop is signed out too", !rest.document && !rest.texts && !rest.files && (await client(second).query(api.users.me, {})) === null);
}
async function limits() {
  const a = await start(), b = await start(), most = Number(process.env.TEST_PERSON_LIMIT ?? 1000); await run("setUploads", { userId: a.userId, uploads: most - 1 });
  const last = await upload(a, "insurance", "good-insurance.pdf"), over = await upload(a, "bank", "good-bank.pdf"), burst = await Promise.all([1, 2, 3].map(() => upload(a, "bank", "good-bank.pdf")));
  ok("Daily limit: the last allowed upload works, and every one after it is refused", last.status === 200 && [over, ...burst].every((r) => r.status === 429), [last, over, ...burst].map((r) => r.status).join());
  ok("Daily limit: one person's limit doesn't stop another", (await upload(b, "bank", "good-bank.pdf")).status === 200); await settled(a); await settled(b);
  const { page } = await browse(a); await page.goto(url + "/#/document/bank"); await page.getByRole("button", { name: "Choose a file" }).waitFor(); await page.locator("input[type=file]").setInputFiles(join(dir, "good-bank.pdf")); await page.getByText("You've reached today's limit").waitFor(); await shot(page, "6-daily-limit"); ok("Daily limit: the page explains it", true);
  await client(a).mutation(api.documents.remove, { id: last.id }); ok("Daily limit: deleting still works, and gives no upload back", (await docs(a)).length === 0 && (await upload(a, "bank", "good-bank.pdf")).status === 429);
}
const all = { limits, strangers, links, signOut, sessionEnds, google, deleting, account }, only = process.env.ONLY?.split(",");
const jobs = Object.fromEntries(Object.entries(all).filter(([n]) => !only || only.includes(n)));
await Promise.all(Object.entries(jobs).map(([n, f]) => f().catch((e) => ok(n + " stopped", false, String(e).slice(0, 600)))));
await browser.close(); await clean(everyone);
console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
