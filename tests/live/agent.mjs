// Runs the document checker's command on made-up files, exactly as the owner would. Usage: npm run test:check
import { execFile } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = process.argv[2], tmp = mkdtempSync(join(tmpdir(), "check-")), f = (n) => join(dir, n), T = ["2027-05-10", "2027-05-20"], P = f("d7-ready.png");
copyFileSync(f("expired-2024-passport.jpg"), join(tmp, "Ananya's old passport (1).jpg"));
let failed = 0;
// On a Mac the internet is blocked while it runs, which proves nothing is sent.
const run = (args, cwd) => new Promise((done) => { const cmd = ["npm", "run", "-s", "check", ...args], mac = process.platform === "darwin"; execFile(mac ? "sandbox-exec" : cmd[0], mac ? ["-p", "(version 1)(allow default)(deny network*)", ...cmd] : cmd.slice(1), { env: { ...process.env, INIT_CWD: undefined }, cwd }, (_, out, err) => done(out + err)); });
const cases = [
  ["REQUIRED 1: passport that expired in 2024", [f("expired-2024-passport.jpg")], "NEEDS FIXING", /expired on 19 Mar 2024/],
  ["REQUIRED 2: unreadable passport photo", [f("bad-unreadable-passport.jpg")], "NOT SURE", /too blurry/],
  ["Damaged file", [f("d5-damaged.pdf")], "NOT SURE", /couldn't open/], ["Locked PDF", [f("d1-locked.pdf")], "NOT SURE", /password/], ["Not a document", [f("d5-program.pdf")], "NOT SURE", /can't read this kind/],
  ["Expired passport with spaces and an apostrophe in its name", [join(tmp, "Ananya's old passport (1).jpg")], "NEEDS FIXING", /19 Mar 2024/],
  ["Good passport, trip dates given", [f("good-passport.jpg"), ...T], "GOOD", /Only the embassy decides/], ["Good passport, no trip dates", [f("good-passport.jpg")], "NOT SURE", /don't know your trip dates/],
  ["Passport one day short", [f("d7-day-short.png"), ...T], "NEEDS FIXING", /20 Aug 2027/], ["Passport on the exact day", [f("d7-exact.png"), ...T], "GOOD", /matches/],
  ["Insurance with dates and passport", [f("good-insurance.pdf"), ...T, P], "GOOD", /matches/], ["Insurance, trip a day longer", [f("good-insurance.pdf"), "2027-05-10", "2027-06-30", P], "NEEDS FIXING", /entire stay/],
  ["Insurance alone", [f("good-insurance.pdf")], "NOT SURE", /can't compare the name/], ["Dates that read two ways", [f("d8-two-ways.pdf"), ...T, P], "NOT SURE", /two ways/], ["Two documents in one file", [f("d14-two-documents.pdf")], "NOT SURE", /can't tell which/],
  ["Another person's bank statement", [f("d13-other-person.pdf"), ...T, P], "NOT SURE", /passport says/],
  ["No file", [], null, /Which file/], ["File that doesn't exist", [f("nothing.pdf")], null, /couldn't find this file/], ["Too large", [f("d6-over.pdf")], null, /5 MB/],
];
const next = cases[Symbol.iterator]();
await Promise.all([1, 2, 3, 4].map(async () => { for (const [name, args, want, says] of next) {
  const out = await run(args), got = out.match(/^RESULT: (.+)$/m)?.[1] ?? null, pass = got === want && says.test(out); if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}: ${got ?? "no result, explains why"}${pass ? "" : "\n" + out}`);
} }));
rmSync(tmp, { recursive: true }); console.log(failed ? `${failed} failed` : "All passed"); process.exit(failed ? 1 : 0);
