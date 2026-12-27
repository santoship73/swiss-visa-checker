// P11: automatic deletion with the limit set to 5 minutes. The limit goes back to 30 days as soon as the file is uploaded.
// Usage: node --env-file=.env.local tests/live/auto-delete.mjs <files folder>
import { ConvexHttpClient } from "convex/browser";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { api } from "../../convex/_generated/api.js";
import { clean, run, signIn } from "./people.mjs";
const env = (...a) => execFileSync("npx", ["convex", "env", ...a], { stdio: "pipe" }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const [p] = await signIn(1), db = new ConvexHttpClient(process.env.CONVEX_URL, { auth: p.accessToken });
const send = async () => {
  const f = new FormData(); f.set("itemId", "insurance"); f.append("files", new Blob([readFileSync(process.argv[2] + "/good-insurance.pdf")]), "i.pdf");
  return (await fetch(process.env.CONVEX_SITE_URL + "/upload", { method: "POST", headers: { Authorization: "Bearer " + p.accessToken }, body: f })).json();
};
await db.mutation(api.applications.saveTrip, { trip: { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2027-05-10", returnDate: "2027-05-20", adult: true, workStatus: "employed" } });
let id, storageIds;
try { env("set", "KEEP_MINUTES", "5"); ({ id } = await send()); storageIds = await run("storageIds", { id }); } finally { env("remove", "KEEP_MINUTES"); }
console.log("LIMIT IS BACK TO 30 DAYS");
const deleteAt = (await db.query(api.applications.get, {})).documents[0].deleteAt;
await wait(20000); const before = await run("left", { id, storageIds });
await wait(deleteAt - Date.now() + 5000); const after = await run("left", { id, storageIds });
await clean([p.userId]);
const ok = before.document && before.texts && before.files && !after.document && !after.texts && !after.files;
console.log(ok ? "PASS" : "FAIL", "P11 before", JSON.stringify(before), "after 5 minutes", JSON.stringify(after));
process.exit(ok ? 0 : 1);
