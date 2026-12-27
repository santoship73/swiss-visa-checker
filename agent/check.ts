// Checks one document with the app's own reader and rules, on this Mac only. Nothing is uploaded or saved.
// Usage: npm run check FILE [LEAVE-DATE RETURN-DATE] [PASSPORT-FILE]      dates look like 2027-05-04
import { readFileSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
import { readFile } from "../convex/reader/readFile";
import { isDate, showDate, todayInIndia } from "../shared/checker/dates";
import { readDetails, type Readings } from "../shared/checker/extract";
import { checkYourself, whatWasChecked } from "../shared/checker/good";
import { checkAll, isDated } from "../shared/checker/rules";
import { FIELDS_FOR, isDateField, labelFor, type DocType, type Note } from "../shared/checker/types";
import { MAX_FILE_BYTES, MIN_CONFIDENCE } from "../shared/limits";
import { items, SOURCE } from "../shared/routes/switzerland-india-tourist";

const SAY = { good: "GOOD", fix: "NEEDS FIXING", unsure: "NOT SURE" };
const unsure = (text: string, next: string): Note => ({ level: "unsure", text, next });
const BLURRY = unsure("This is too blurry, dark or cropped to read.", "Use a clearer copy, taken in good light with every corner showing.");
const PROBLEMS = {
  locked: unsure("This PDF is locked with a password.", "Use an unlocked copy."),
  damaged: unsure("I couldn't open this file. It may be damaged or empty.", "Check that it opens on your Mac, or use another copy."),
  unsupported: unsure("I can't read this kind of file.", "Use a PDF, photo, Word (.docx) or text file."),
  unreadable: BLURRY,
  "too-long": unsure("This scan has too many pages for me to read.", "Use only the pages the checklist asks for, up to 20."),
};
type Read = { type: DocType; readings: Readings; text: string };

const stop = (text: string): never => { console.log(`\n${text}\n`); process.exit(1); };
function answer(file: string, title: string | null, notes: Note[], details: string[] = [], yourself: string[] = [], checked: string[] = []): never {
  const level = notes.some((n) => n.level === "fix") ? "fix" : notes.length ? "unsure" : "good";
  const lines = ["", `RESULT: ${SAY[level]}`, `File: ${basename(file)}${title ? ` (${title.toLowerCase()})` : ""}`, ""];
  if (level === "good") lines.push("Why: everything I can check matches the official checklist.", ...checked.map((c) => `  - ${c}`), "");
  for (const n of notes) lines.push(`${n.level === "fix" ? "Needs fixing" : "Not sure"}: ${n.text}`, `  What to do: ${n.next}`, "");
  if (details.length) lines.push("What I read (please compare it with your document):", ...details.map((d) => `  ${d}`), "");
  if (yourself.length) lines.push("Check these yourself, because I can't see them:", ...yourself.map((t) => `  - ${t}`), "");
  lines.push(`Official checklist: ${SOURCE}`, "This isn't an official visa service. Only the embassy decides who gets a visa.", "");
  console.log(lines.join("\n"));
  process.exit(0);
}

/** Reads one file and works out what it is. If that isn't clear, it says so instead of picking one. */
async function read(file: string): Promise<Read | Note> {
  const r = await readFile(readFileSync(file));
  if (!r.ok) return PROBLEMS[r.reason];
  if (r.confidence !== null && r.confidence < MIN_CONFIDENCE) return BLURRY;
  const text = r.pages.join("\n");
  if (!text.trim()) return PROBLEMS.damaged;
  const fits = [...new Set(items.map((i) => i.type))].filter((t) => t !== "unlisted").map((type) => ({ type, text, readings: readDetails(type, r.pages, r.faintDates) })).filter((x) => x.readings.dmy.typeCheck === "ok");
  if (fits.length === 1) return fits[0];
  return unsure(fits.length ? "I can't tell which document this is, because it fits more than one." : "I can't tell which visa document this is.", "Check it's the right file, with one document in it, or use a clearer copy.");
}

const args = process.argv.slice(2), files = args.filter((a) => !/^\d{4}-\d\d-\d\d$/.test(a)).map((a) => resolve(process.env.INIT_CWD ?? ".", a)), dates = args.filter((a) => /^\d{4}-\d\d-\d\d$/.test(a));
const today = todayInIndia(Date.now()), [file, passportFile] = files, [leave, back] = dates;
if (!file) stop("Which file? Type: npm run check, then a space, then drag the file into this window and press Return.");
if (files.length > 2) stop("That's more than one document. If the file's name has spaces, drag the file into this window instead of typing its name.");
if (dates.length === 1 || dates.length > 2 || dates.some((d) => !isDate(d)) || (dates.length && leave > back)) stop("Give both trip dates, leaving first, like this: 2027-05-04 2027-05-14");
for (const f of files) {
  const s = statSync(f, { throwIfNoEntry: false });
  if (!s?.isFile()) stop(`I couldn't find this file: ${f}`);
  if (s!.size > MAX_FILE_BYTES) stop(`${basename(f)} is larger than 5 MB, which is the limit for one file.`);
}

try {
  const doc = await read(file);
  if ("level" in doc) answer(file, null, [doc]);
  const { type, readings, text } = doc as Read, r = readings.dmy, f = r.fields, item = items.find((i) => i.type === type)!, dated = isDated(type), extra: Note[] = [];

  // Without trip dates, nothing is compared with a made-up trip. A passport is held to today, the earliest possible trip.
  const own = dated && isDate(f.start) && isDate(f.end), trip = dates.length ? { departDate: leave, returnDate: back } : own ? { departDate: f.start!, returnDate: f.end! } : { departDate: today, returnDate: today };
  const docs = [{ itemId: item.id, reading: r, corrections: {}, text }];
  if (type !== "passport" && passportFile) {
    const p = await read(passportFile);
    if ("level" in p || p.type !== "passport" || !p.readings.dmy.flags.includes("nameAgrees")) extra.push(unsure("I couldn't read the name on your passport clearly enough to compare it.", "Use a clearer photo of the passport page."));
    else docs.push({ itemId: "passport", reading: p.readings.dmy, corrections: {}, text: p.text });
  }
  let notes = checkAll(items, docs, { ...trip, workStatus: "employed" }, today).get(item.id)!.notes;
  if (extra.length) notes = notes.filter((n) => !n.text.startsWith("We need your passport first"));
  notes = notes.map((n) => (n.text.startsWith("We need your passport first") ? unsure("I can't compare the name without your passport.", "Add your passport file at the end of the command.") : n));
  if (!dates.length && (dated || type === "passport")) {
    // These would mention a trip I wasn't told about.
    if (dated && !own) notes = [...notes.filter((n) => !(n.text + n.next).includes(showDate(today))), unsure("I couldn't read the dates in this document.", "Use a clearer copy, or the page that shows the dates.")];
    if (!notes.some((n) => n.level === "fix")) extra.push(unsure("I don't know your trip dates, so I can't check the dates against them.", "Add the day you leave and the day you return after the file, like this: 2027-05-04 2027-05-14"));
  }
  // The app asks the traveller to confirm unclear dates. Here nobody does, so a result can't rest on them.
  const twoWays = !!readings.mdy, faint = r.flags.includes("datesFaint"), proven = type === "passport" && r.flags.includes("expiryAgrees") && notes.filter((n) => n.level === "fix").every((n) => /^This passport expire/.test(n.text));
  if (twoWays || r.flags.includes("datesConflict") || (faint && !(proven && notes.some((n) => n.level === "fix")))) {
    notes = notes.map((n) => (n.level === "fix" ? { ...n, level: "unsure" as const, text: `This may be a problem, but I may have misread a date. ${n.text}` } : n));
    extra.push(unsure(twoWays ? "A date in it can be read two ways, such as 3 April or 4 March." : faint ? "Some dates are hard to read, so I may have misread one." : "It shows more than one set of dates.", "Compare the dates below with your document, or use a clearer copy."));
  }
  const details = FIELDS_FOR[type].map((k) => `${labelFor(type, k)}: ${f[k] ? (isDateField(k) && isDate(f[k]) ? showDate(f[k]!) : k === "cover" ? `${r.currency} ${f[k]}` : f[k]) : "couldn't read"}`);
  answer(file, item.title, [...notes, ...extra], details, checkYourself(item), whatWasChecked(item, r, { ...trip, workStatus: "employed" }));
} catch {
  // No details: an error could hold text from the document.
  answer(file, null, [unsure("Something went wrong while reading this.", "Try again, or use a different copy.")]);
}
