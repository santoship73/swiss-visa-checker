// Runs the document Must cases against the real server, using made-up files only.
// Usage: node --env-file=.env.local tests/live/must-cases.mjs <folder with the made-up files>
import { ConvexHttpClient } from "convex/browser";
import { signIn, clean } from "./people.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { api } from "../../convex/_generated/api.js";

const dir = process.argv[2], site = process.env.CONVEX_SITE_URL, rows = [];
const trip = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-10", returnDate: "2027-05-20", adult: true, workStatus: "employed" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function traveller() {
  const { accessToken: token } = pool.pop(), db = new ConvexHttpClient(process.env.CONVEX_URL, { auth: token });
  await db.mutation(api.applications.saveTrip, { trip });
  const me = {
    token, db, app: () => db.query(api.applications.get, {}),
    doc: async (item) => (await me.app()).documents.find((d) => d.itemId === item),
    async send(item, ...files) {
      const f = new FormData(); f.set("itemId", item);
      for (const n of files) f.append("files", new Blob([readFileSync(join(dir, n))]), n);
      const r = await fetch(site + "/upload", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: f }); return { status: r.status, ...(await r.json()) };
    },
    async read(item) { for (let i = 0; i < 120; i++) { const d = await me.doc(item); if (d && d.status !== "checking") return d; await wait(700); } throw new Error("Stuck on checking: " + item); },
    async confirm(item, change = {}, dateOrder) {
      const d = await me.doc(item);
      if (d.status === "confirm" || Object.keys(change).length) await db.mutation(api.documents.confirm, { id: d._id, fields: { ...(dateOrder === "mdy" ? d.otherFields : d.fields), ...change }, dateOrder });
      return await me.doc(item);
    },
    async check(item, ...files) { const s = await me.send(item, ...files); if (s.error) return { refused: s.error }; await me.read(item); return await me.confirm(item); },
  };
  return me;
}
// A traveller whose passport has already been read, so names can be compared.
const ready = async () => { const t = await traveller(); const p = await t.check("passport", "d7-ready.png"); if (p.result !== "good") throw new Error("Passport for the test wasn't good: " + p.notes?.[0]?.text); return t; };
const said = (d) => (d.refused ? `refused: ${d.refused}` : `${d.result}${d.notes?.[0] ? ": " + d.notes[0].text : ""}`);
const NOT_GOOD = ["fix", "unsure"];
const cases = [];
const add = (no, what, expected, run) => cases.push({ no, what, expected, run });
const simple = (no, what, item, files, want) => add(no, what, [want].flat().join(" or "), async () => {
  const t = item === "passport" ? await traveller() : await ready(), d = await t.check(item, ...[files].flat());
  return [d.refused ? want === "refused" : [want].flat().includes(d.result), said(d)];
});

simple("S1", "Correct passport photo", "passport", "good-passport.jpg", "good");
simple("S2", "Correct bank statement (scan)", "bank", "good-bank.pdf", "good");
simple("S3", "Correct insurance", "insurance", "good-insurance.pdf", "good");
simple("S4", "Correct flight reservation", "flight", "good-flight.pdf", "good");
simple("S5", "Correct letter (Word)", "letter", "good-letter.docx", "good");
simple("S6", "MISTAKE: expired passport", "passport", "bad-expired-passport.jpg", NOT_GOOD);
simple("S7", "MISTAKE: name doesn't match", "bank", "bad-name-bank.pdf", NOT_GOOD);
simple("S8", "MISTAKE: missing page", "bank", "bad-missing-page-bank.pdf", NOT_GOOD);
simple("S9", "MISTAKE: wrong document", "insurance", "bad-wrong-document.pdf", NOT_GOOD);
simple("S10", "MISTAKE: unreadable photo", "passport", "bad-unreadable-passport.jpg", NOT_GOOD);
add("D1", "Password-protected PDF", "asks for an unlocked copy", async () => { const d = await (await traveller()).check("bank", "d1-locked.pdf"); return [d.result === "unsure" && /unlocked copy/.test(d.notes[0].next), said(d)]; });
for (const k of ["soft-blur", "dark", "cropped", "glare"]) add("D2", `Passport photo: ${k}`, "unsure, asks for a clearer photo", async () => { const d = await (await traveller()).check("passport", `d2-${k}.jpg`); return [d.result === "unsure" && d.notes.some((n) => /clearer/i.test(n.next)), said(d)]; });
simple("D3", "Photo sideways", "passport", "d3-sideways.heic", ["good", "unsure"]);
simple("D3", "Photo upside down", "passport", "d3-upside-down.jpg", ["good", "unsure"]);
simple("D4", "iPhone HEIC photo", "passport", "d4-passport.heic", "good");
simple("D5", "Empty file", "bank", "d5-empty.pdf", "refused");
simple("D5", "Program renamed to .pdf", "bank", "d5-program.pdf", "refused");
add("D5", "Damaged PDF", "plain reason", async () => { const d = await (await traveller()).check("bank", "d5-damaged.pdf"); return [d.result === "unsure" && /damaged/.test(d.notes[0].text), said(d)]; });
simple("D6", "Exactly 5 MB", "insurance", "d6-exact.pdf", "good");
add("D6", "One byte over 5 MB", "refused, shows the limit", async () => { const d = await (await traveller()).check("insurance", "d6-over.pdf"); return [/5 MB/.test(d.refused ?? ""), said(d)]; });
for (const [k, want] of [["yesterday", "fix"], ["today", "fix"], ["day-short", "fix"], ["exact", "good"]]) simple("D7", `Passport expiry: ${k}`, "passport", `d7-${k}.png`, want);
add("D8", "Date that reads two ways", "traveller must choose", async () => {
  const t = await ready(); await t.send("insurance", "d8-two-ways.pdf"); const d = await t.read("insurance");
  let blocked = false; try { await t.confirm("insurance"); } catch { blocked = true; }
  const after = await t.confirm("insurance", {}, "dmy");
  return [!!d.otherFields && !d.result && blocked && after.result === "good", `asked to choose: ${blocked}; after choosing: ${after.result}`];
});
add("D9", "Similar characters misread in a name", "value shown, can be corrected", async () => {
  const t = await ready(); await t.send("bank", "d9-characters.pdf"); const d = await t.read("bank"), a = await t.confirm("bank", { name: "ANANYA VERMATEST" });
  return [!!d.fields.name && a.corrections.name === "ANANYA VERMATEST" && a.fields.name === d.fields.name, `shown “${d.fields.name}”, corrected to “${a.corrections.name}”, both kept`];
});
add("D10", "Correction would make a bad document good", "unsure, says what to check", async () => {
  const t = await traveller(); await t.send("passport", "bad-expired-passport.jpg"); await t.read("passport");
  const before = await t.confirm("passport"), d = await t.confirm("passport", { expiryDate: "2031-03-19", issueDate: "2021-03-20" });
  return [before.result === "fix" && d.result === "unsure" && /check/i.test(d.notes[0].next), `${before.result}, then ${said(d)}`];
});
simple("D11", "Statement missing its middle page", "bank", "bad-missing-page-bank.pdf", NOT_GOOD);
for (const [k, want] of [["initial", "unsure"], ["order", "unsure"], ["one-word", "unsure"], ["spaces", "good"]]) simple("D12", `Name: ${k}`, "bank", `d12-${k}.pdf`, want);
simple("D13", "Another person's statement", "bank", "d13-other-person.pdf", NOT_GOOD);
simple("D14 (Should)", "Two documents in one PDF", "bank", "d14-two-documents.pdf", "unsure");
add("D16 (Should)", "New version of a document", "one current result", async () => { const t = await ready(); await t.check("bank", "bad-missing-page-bank.pdf"); await t.check("bank", "good-bank.pdf"); await t.check("bank", "good-bank.pdf"); const n = (await t.app()).documents.filter((d) => d.itemId === "bank"); return [n.length === 1 && n[0].result === "good", `${n.length} statement, ${n[0].result}`]; });
add("D17", "Connection drops during upload", "nothing half-saved, can retry", async () => {
  const t = await traveller(), c = new AbortController(), f = new FormData(); f.set("itemId", "insurance"); f.append("files", new Blob([readFileSync(join(dir, "d6-exact.pdf"))]), "x.pdf");
  // Sends exactly half, then cuts the connection, so a busy computer can't change what is tested.
  const whole = new Response(f), type = whole.headers.get("content-type"), bytes = new Uint8Array(await whole.arrayBuffer()), half = new ReadableStream({ start(s) { s.enqueue(bytes.slice(0, bytes.length / 2)); } });
  const p = fetch(site + "/upload", { method: "POST", headers: { Authorization: `Bearer ${t.token}`, "Content-Type": type }, body: half, duplex: "half", signal: c.signal }).catch(() => "cut"); await wait(1500); c.abort(); const cut = await p; await wait(3000);
  const n = (await t.app()).documents.length, again = await t.send("insurance", "good-insurance.pdf");
  return [cut === "cut" && n === 0 && !!again.id, `upload ${cut === "cut" ? "cut off" : "finished too soon to test"}; saved files: ${n}; retry worked: ${!!again.id}`];
});
add("X1", "Whole application with every document correct", "all good", async () => {
  const t = await ready();
  for (const [i, f] of [["letter", "good-letter.txt"], ["insurance", "good-insurance.pdf"], ["flight", "good-flight.pdf"], ["hotel", "good-hotel.pdf"], ["payslips", "good-payslips.pdf"], ["bank", "good-bank.pdf"], ["itr", "good-itr.pdf"]]) { const s = await t.send(i, f); if (s.error) return [false, `${i}: ${s.error}`]; await t.read(i); await t.confirm(i); }
  const docs = (await t.app()).documents, bad = docs.filter((d) => d.result !== "good");
  return [docs.length === 8 && !bad.length, bad.length ? bad.map((d) => d.itemId + " " + said(d)).join(" | ") : `${docs.length} of 8 good`];
});
add("X2", "Second person uses the first person's document", "refused", async () => {
  const a = await ready(), b = await traveller(), d = await a.doc("passport"); let refused = false;
  try { await b.db.mutation(api.documents.confirm, { id: d._id, fields: {} }); } catch { refused = true; }
  return [refused && (await b.app()).documents.length === 0, refused ? "refused" : "ALLOWED"];
});

if (process.env.ONLY) cases.splice(0, cases.length, ...cases.filter((c) => c.what === process.env.ONLY)); // to run one case by its name
const queue = cases.map((c, i) => ({ ...c, i }));
const t0 = Date.now(), pool = await signIn(cases.length + 4), everyone = pool.map((p) => p.userId);
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let c; (c = queue.shift()); ) {
    let ok = false, actual;
    try { [ok, actual] = await c.run(); } catch (e) { actual = "ERROR " + (e.data ?? e.message); }
    rows[c.i] = { no: c.no, case: c.what, expected: c.expected, actual, pass: ok ? "PASS" : "FAIL" };
  }
}));
await clean(everyone);
for (const r of rows) console.log(`${r.pass}  ${r.no.padEnd(12)} ${r.case}\n        expected ${r.expected} | got ${r.actual}`);
const fail = rows.filter((r) => r.pass === "FAIL").length;
console.log(`\n${rows.length - fail} passed, ${fail} failed, ${Math.round((Date.now() - t0) / 1000)} s`);
if (!process.env.ONLY) writeFileSync(join(dir, "results.json"), JSON.stringify({ date: new Date().toISOString(), rows }, null, 1));
process.exit(fail ? 1 : 0);
