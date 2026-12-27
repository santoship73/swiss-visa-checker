// Compares the details with the official checklist. Pure code: same details in, same result out.
import { INSURER_SOURCE, route, type ChecklistItem } from "../routes/switzerland-india-tourist";
import { addDays, addMonths, isDate, showDate } from "./dates";
import { compareNames, textHasName } from "./names";
import { missingDays, nightsWithout, sayAll, staysOf } from "./timeline";
import { DOC_NAMES, type Fields, type Note, type Reading, type Trip, type Verdict } from "./types";

export type DocInput = { itemId: string; reading: Reading; corrections: Fields; text: string };
type Ctx = { trip: Trip; today: string; passportName: string | null };

const verdict = (notes: Note[]): Verdict => {
  const sorted = [...notes.filter((n) => n.level === "fix"), ...notes.filter((n) => n.level === "unsure")];
  return { result: sorted[0]?.level ?? "good", notes: sorted };
};
const both = (a: string, av: string, b: string, bv: string) => [{ label: a, value: av }, { label: b, value: bv }];
const span = (a: string, b: string) => `${showDate(a)} to ${showDate(b)}`;
const ENTIRE_STAY = "Has to cover the entire stay";
const CLEARER = "Upload a clearer copy, with every corner of the page showing.";
const LOOK = "Compare it with the official checklist, or ask your visa centre.";

function typeNotes(item: ChecklistItem, r: Reading): Note[] {
  if (r.flags.includes("otherLanguage")) return [{ level: "unsure", text: "This isn't in English, so we can't check it.", next: "Upload an English copy if you have one, or ask your visa centre whether they accept this language." }];
  const want = DOC_NAMES[item.type as keyof typeof DOC_NAMES];
  if (r.typeCheck === "wrong")
    return [{ level: "fix", text: `This looks like ${DOC_NAMES[r.looksLike!]}, not ${want}.`, next: item.type === "itr" ? "Upload the ITR-V or the Acknowledgement. The checklist accepts nothing else." : `Upload ${want} here instead.` }];
  if (r.typeCheck === "mixed") return [{ level: "unsure", text: `This file seems to include ${DOC_NAMES[r.looksLike!]} as well.`, next: `Upload only ${want} here, and put the other document in its own place.` }];
  if (r.typeCheck === "unknown") return [{ level: "unsure", text: `We couldn't tell whether this is ${want}.`, next: `Check it's the right file. If it is, ${CLEARER.charAt(0).toLowerCase()}${CLEARER.slice(1)}` }];
  return [];
}

function pageNotes(item: ChecklistItem, r: Reading): Note[] {
  if (r.flags.includes("severalPageTotals")) return [{ level: "unsure", text: "The page numbers don't belong to one single document, so we can't tell if a page is missing.", next: "Upload one complete statement covering the last 3 months." }];
  if (r.pagesTotal) {
    const missing = Array.from({ length: r.pagesTotal }, (_, i) => i + 1).filter((p) => !r.pagesSeen.includes(p));
    if (!missing.length) return [];
    const which = `Page ${missing.slice(0, 5).join(", ")} of ${r.pagesTotal}`;
    return r.pageCount < r.pagesTotal
      ? [{ level: "fix", text: `${which} is missing.`, next: "Upload the complete document, with every page." }]
      : [{ level: "unsure", text: `We couldn't find ${which.toLowerCase()}.`, next: `Check every page is there. ${CLEARER}` }];
  }
  return item.type === "bank" ? [{ level: "unsure", text: "The pages aren't numbered, so we can't tell if one is missing.", next: "Upload a statement that shows page numbers, such as “Page 1 of 4”." }] : [];
}

function nameNotes(r: Reading, f: Fields, text: string, c: Ctx, item: ChecklistItem): Note[] {
  if (!c.passportName) return [{ level: "unsure", text: "We need your passport first, to compare the names.", next: "Upload your passport and confirm its details." }];
  if (!f.name) return textHasName(text, c.passportName) ? [] : [{ level: "unsure", text: `We couldn't find the name on your passport, ${c.passportName}, in this document.`, next: `Check it's your document and that the name is spelled the same. ${CLEARER}` }];
  const names = f.name.split(",").map((n) => n.trim()).filter(Boolean), checks = names.map((n) => compareNames(n, c.passportName!));
  const listed = item.type === "flight" || item.type === "insurance" || item.type === "hotel"; // these can list several travellers
  if (listed ? checks.includes("match") : checks.every((x) => x === "match")) return [];
  const said = { short: "The name is different from your passport.", values: both("Passport", c.passportName, DOC_NAMES[item.type as keyof typeof DOC_NAMES].replace(/^(an?|proof of) /, "").replace(/^./, (x) => x.toUpperCase()), f.name) };
  if (checks.includes("unclear") || checks.includes("match"))
    return [{ level: "unsure", text: `The name here is “${f.name}”, but your passport says “${c.passportName}”.`, next: `If it's you, for example after marriage or with initials, check whether the official checklist or your visa centre asks for proof.`, ...said }];
  return [{ level: "unsure", text: `The name here is “${f.name}”, but your passport says “${c.passportName}”.`, next: "Check it's your document. If it is, ask for the name to be corrected.", ...said }];
}

function passportNotes(r: Reading, f: Fields, c: Ctx): Note[] {
  const out: Note[] = [], { monthsAfterReturn, issuedWithinYears } = route.passport, blur = `Upload a clearer photo of the page with your photo, with the two coded lines at the bottom showing.`;
  if (!isDate(f.expiryDate)) out.push({ level: "unsure", text: "We couldn't read the expiry date.", next: blur });
  else {
    const needed = addMonths(c.trip.returnDate, monthsAfterReturn);
    if (f.expiryDate < c.today) out.push({ level: "fix", text: `This passport expired on ${showDate(f.expiryDate)}.`, next: "Renew your passport, then upload the new one.", short: "Your passport has expired.", values: both("Passport expires", showDate(f.expiryDate), "Needed until", showDate(needed)), rule: "At least 3 months validity after the scheduled return" });
    else if (f.expiryDate < needed) out.push({ level: "fix", text: `This passport expires on ${showDate(f.expiryDate)}. The checklist asks for “at least 3 months validity after the scheduled return”, which is ${showDate(needed)} or later.`, next: "Renew your passport, then upload the new one.", short: "Your passport expires too soon after the trip.", values: both("Passport expires", showDate(f.expiryDate), "Needed until", showDate(needed)), rule: "At least 3 months validity after the scheduled return" });
  }
  if (!isDate(f.issueDate)) out.push({ level: "unsure", text: "We couldn't read the issue date.", next: blur });
  else {
    const tooOld = addMonths(f.issueDate, issuedWithinYears * 12);
    if (f.issueDate > c.today) out.push({ level: "unsure", text: `The issue date, ${showDate(f.issueDate)}, is in the future.`, next: `Check the date. ${blur}` });
    else if (tooOld < c.today) out.push({ level: "fix", text: `This passport was issued on ${showDate(f.issueDate)}. The checklist asks for one “issued within the last 10 years”.`, next: "Renew your passport, then upload the new one.", short: "Your passport was issued more than 10 years ago.", values: both("Passport issued", showDate(f.issueDate), "Oldest allowed", showDate(addMonths(c.today, -issuedWithinYears * 12))), rule: "Issued within the last 10 years" });
    else if (tooOld < c.trip.returnDate) out.push({ level: "unsure", text: `This passport will be more than 10 years old before you return.`, next: "Ask your visa centre whether they'll accept it, or renew it first." });
    if (isDate(f.expiryDate) && f.expiryDate <= f.issueDate) out.push({ level: "unsure", text: "The expiry date is before the issue date, so one was misread.", next: blur });
  }
  if (isDate(f.dob) && addMonths(f.dob, 18 * 12) > c.today) out.push({ level: "unsure", text: "This passport belongs to someone under 18. We don't support children's applications yet.", next: "Use the official checklist's section for children." });
  if (!f.name || !r.flags.includes("nameAgrees")) out.push({ level: "unsure", text: "The printed name and the coded lines didn't match clearly.", next: blur });
  if (!r.flags.includes("coded")) out.push({ level: "unsure", text: "We couldn't read the two coded lines at the bottom, which we use to double-check the dates.", next: blur });
  else {
    if (!r.flags.includes("expiryAgrees") || !r.flags.includes("dobAgrees")) out.push({ level: "unsure", text: "The printed dates and the coded lines at the bottom don't agree.", next: blur });
    if (!r.flags.includes("indian")) out.push({ level: "unsure", text: "We couldn't confirm that this is an Indian passport.", next: `This checklist is only for Indian citizens. ${blur}` });
  }
  return out;
}

function insuranceNotes(r: Reading, f: Fields, c: Ctx): Note[] {
  const out: Note[] = [], min = route.insurance.minimumEuro;
  if (!f.cover) out.push({ level: "unsure", text: "We couldn't find the medical cover amount.", next: "Upload the page showing the sum insured. The checklist asks for at least 30,000 Euro per person." });
  else if (r.currency !== "EUR") out.push({ level: "unsure", text: `The cover is shown as ${r.currency} ${Number(f.cover).toLocaleString("en-IN")}, but the rule is in euros: at least 30,000 Euro per person.`, next: "Ask your insurer for a certificate that shows the cover in euros." });
  else if (r.flags.includes("severalAmounts")) out.push({ level: "unsure", text: "It shows several cover amounts, so we can't tell which one is medical cover.", next: "Check that medical cover is at least 30,000 Euro per person." });
  else if (+f.cover < min) out.push({ level: "fix", text: `The cover is EUR ${Number(f.cover).toLocaleString("en-US")}. The checklist asks for a “minimum coverage of 30,000 Euro per person”.`, next: "Get a policy with higher medical cover.", short: "The insurance cover is too low.", values: both("Insurance", `EUR ${Number(f.cover).toLocaleString("en-US")}`, "Needed", "EUR 30,000"), rule: "Minimum coverage of 30,000 Euro per person" });
  if (!isDate(f.start) || !isDate(f.end)) out.push({ level: "unsure", text: "We couldn't read the dates the policy covers.", next: "Upload the page showing the policy dates." });
  else if (f.start > c.trip.departDate || f.end < c.trip.returnDate) out.push({ level: "fix", text: `The policy runs ${showDate(f.start)} to ${showDate(f.end)}, but your trip is ${showDate(c.trip.departDate)} to ${showDate(c.trip.returnDate)}. It “has to cover the entire stay”.`, next: "Ask your insurer to change the dates, then upload the new policy.", short: `The insurance doesn't cover ${sayAll(missingDays({ start: c.trip.departDate, end: c.trip.returnDate }, f) ?? [])}.`, values: both("Trip", span(c.trip.departDate, c.trip.returnDate), "Insurance", span(f.start, f.end)), rule: ENTIRE_STAY });
  if (r.flags.includes("excludes")) out.push({ level: "unsure", text: "It mentions places that aren't covered, and one may be on your trip.", next: "Ask your insurer to confirm it covers all Schengen countries." });
  else if (!r.flags.includes("schengen") && !r.flags.includes("worldwide")) out.push({ level: "unsure", text: "It doesn't say that it covers the Schengen countries.", next: "Ask your insurer for a certificate that says so." });
  if (!r.flags.includes("repatriation") || !r.flags.includes("urgentCare")) out.push({ level: "unsure", text: "We couldn't find both repatriation and emergency medical treatment, which the checklist asks for.", next: "Upload the page listing what's covered, or ask your insurer." });
  if (!r.insurer) out.push({ level: "unsure", text: "We couldn't find an insurer from the embassy's approved list.", next: `Compare your insurer with the approved list: ${INSURER_SOURCE}` });
  return out;
}

const monthsBetween = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);

function otherNotes(item: ChecklistItem, r: Reading, f: Fields, c: Ctx): Note[] {
  type More = Pick<Note, "short" | "values" | "rule">;
  const out: Note[] = [], unsure = (text: string, next = LOOK, more: More = {}) => out.push({ level: "unsure", text, next, ...more }), fix = (text: string, next: string, more: More = {}) => out.push({ level: "fix", text, next, ...more });
  const { departDate, returnDate } = c.trip, trip = { start: departDate, end: returnDate }, tripDates = span(departDate, returnDate);
  switch (item.type) {
    case "bank": {
      if (!isDate(f.start) || !isDate(f.end)) { unsure("We couldn't read which dates the statement covers.", "Upload a statement that shows its period."); break; }
      if (addDays(f.end, 1) < addMonths(f.start, 3)) fix(`It covers ${showDate(f.start)} to ${showDate(f.end)}. The checklist asks for the last 3 months.`, "Upload a statement covering a full 3 months.");
      else if (f.end > c.today) unsure("The statement ends in the future.", "Check the dates, and upload a newer copy if they're wrong.");
      else if (addDays(f.end, 31) < c.today) unsure(`It ends on ${showDate(f.end)}, so it may not count as the last 3 months.`, "Upload a newer statement.");
      if (!f.balance) unsure("We couldn't read the closing balance.", "Upload the page that shows it.");
      if (item.id === "pension" && !r.flags.includes("pension")) unsure("We couldn't see a pension payment in it.", "Upload the account your pension is paid into.");
      if (item.id === "bank" && c.trip.workStatus === "employed" && !r.flags.includes("salary")) unsure("We couldn't see your salary being paid in. The checklist asks for the account in which it is credited.", "Upload the account your salary is paid into.");
      break;
    }
    case "payslip": {
      if (!r.found.length) { unsure("We couldn't read which months these are for.", CLEARER); break; }
      if (r.found.length < 3) { fix(`We found ${r.found.length} month${r.found.length > 1 ? "s" : ""}. The checklist asks for the last 3 months.`, "Upload all three slips together."); break; }
      const last = r.found.slice(-3), age = monthsBetween(last[2], c.today);
      if (r.found.length > 3 || monthsBetween(last[0], last[2]) !== 2) unsure("These don't look like 3 months in a row.", "Upload only the slips for the last 3 months.");
      if (age < 0 || age > 1) unsure("These may not be your 3 most recent salary slips.", "Upload the 3 latest ones.");
      break;
    }
    case "itr": {
      const current = +c.today.slice(0, 4) - (c.today.slice(5) < "04-01" ? 1 : 0), y = r.found.map(Number);
      if (r.flags.includes("itrFullForm")) fix("This includes the full tax return form. The checklist accepts only the ITR-V (Verification Form) or Acknowledgement.", "Download the ITR-V or Acknowledgement for both years from the income tax website, and upload those.");
      else if (r.flags.includes("itrUnproven")) unsure("We couldn't confirm that this is the ITR-V or Acknowledgement for each year. The checklist accepts nothing else.", "Upload the ITR-V or Acknowledgement for both years.");
      if (!y.length) unsure("We couldn't read the assessment year.", CLEARER);
      else if (y.length < 2) fix(`We found one assessment year, ${y[0]}-${String(y[0] + 1).slice(2)}. The checklist asks for the last 2.`, "Upload both years together.");
      else if (y.length > 2 || y[1] - y[0] !== 1) unsure("These don't look like the last 2 assessment years.", "Upload only the 2 most recent years.");
      else if (y[1] !== current) unsure(`The latest assessment year here is ${y[1]}-${String(y[1] + 1).slice(2)}, so a newer one may be needed.`, "Upload the newest return if you've filed it, or ask your visa centre.");
      break;
    }
    case "letter": {
      if (!r.flags.includes("noObjection")) unsure("We couldn't find a ‘no objection statement’ about the trip.", "Ask for the letter to say there is no objection to your trip.");
      if (!isDate(f.start) || !isDate(f.end)) unsure("We couldn't read the travel or leave dates.", `Ask for the letter to mention your exact travel dates, ${tripDates}.`, { short: "We couldn't read the dates in your letter." });
      else if (f.start !== departDate || f.end !== returnDate) fix(`The letter says ${span(f.start, f.end)}, but your trip is ${tripDates}.`, "Ask for a letter with your exact travel dates, or correct your trip details.", { short: "The letter's dates are different from your trip.", values: both("Trip", tripDates, "Letter", span(f.start, f.end)), rule: "Mentions travel dates and purpose of trip" });
      if (!r.flags.includes("purpose")) unsure("We couldn't find the purpose of the trip.", "Ask for the letter to say the trip is for tourism.");
      if (item.id === "letter" && (!r.flags.includes("position") || !r.flags.includes("service"))) unsure("We couldn't find both your position and how long you've worked there.", "Ask for the letter to mention both.");
      break;
    }
    case "flight": {
      const same = f.start === r.fields.start && f.end === r.fields.end;
      if (same ? r.found.includes(departDate) && r.found.includes(returnDate) : f.start === departDate && f.end === returnDate) break;
      const read = isDate(f.start) && isDate(f.end);
      unsure(read ? `The flights we read are ${span(f.start!, f.end!)}, but your trip is ${tripDates}.` : `We couldn't find both your travel dates, ${showDate(departDate)} and ${showDate(returnDate)}.`, "Check the reservation, or correct your trip details.",
        { short: read ? "The flight dates are different from your trip." : "We couldn't read both flight dates.", ...(read ? { values: both("Trip", tripDates, "Flights", span(f.start!, f.end!)) } : {}) });
      break;
    }
    case "hotel": {
      const stays = staysOf(r.fields, f, r.found), nights = nightsWithout(trip, stays);
      if (!stays.length) unsure("We couldn't read the check-in and check-out dates.", "Upload the page that shows them.", { short: "We couldn't read the hotel dates." });
      else if (nights.length) {
        const which = `the night${nights.length > 1 ? "s" : ""} of ${sayAll(nights)}`;
        unsure(`We found no hotel for ${which}.`, "Upload all your confirmations together. If you're on an overnight flight or staying elsewhere, ask your visa centre what proof they need.", { short: `There's no hotel for ${which}.`, values: both("Trip", tripDates, "Hotel", stays.map(([a, b]) => span(a, b)).join(", ")), rule: "Confirmation of hotel reservations, package tours, advance payments" });
      }
      break;
    }
    case "business":
      if (r.flags.includes("gst") && !(r.flags.includes("annexA") && r.flags.includes("annexB"))) unsure("The checklist asks for GST Registration with annex A and B, and we couldn't find both.", "Upload the certificate with both annexes.");
      break;
    case "income":
      unsure("The checklist doesn't say exactly what counts as proof of regular income, so we can't confirm this.", LOOK);
  }
  return out;
}

const DATED: Partial<Record<string, { what: string; paper: string }>> = {
  insurance: { what: "which days your insurance covers", paper: "policy" }, flight: { what: "which days you fly", paper: "reservation" },
  hotel: { what: "which nights your hotel covers", paper: "confirmation" }, letter: { what: "which dates your letter gives", paper: "letter" },
};
/** These papers skip the confirming step when their dates are clear. */
export const isDated = (type: string) => type in DATED;
/** Why the dates can't be used without asking, or null if they're clear. */
export function dateDoubt(type: string, { dmy, mdy }: { dmy: Reading; mdy?: Reading }): Note | null {
  const d = DATED[type];
  if (!d) return null;
  const why = dmy.flags.includes("unreadable") ? "This is too blurry, dark or cropped to read." : dmy.flags.includes("datesConflict") ? "It shows more than one set of dates."
    : mdy ? "A date in it can be read two ways." : !isDate(dmy.fields.start) || !isDate(dmy.fields.end) ? "We couldn't find both dates." : dmy.flags.includes("datesFaint") ? "The dates are hard to read." : "";
  return why ? { level: "unsure", short: `We're not sure ${d.what}.`, text: why, next: `Look at your ${d.paper} and tell us the dates, or upload a clearer copy.` } : null;
}

export function checkDocument(item: ChecklistItem, d: DocInput, c: Ctx): Verdict {
  if (d.reading.flags.includes("unreadable")) {
    // Dates the traveller typed can still show a problem.
    const f = d.corrections, typed = isDated(item.type) && isDate(f.start) && isDate(f.end), short = typed ? (item.type === "insurance" ? insuranceNotes(d.reading, f, c) : otherNotes(item, d.reading, f, c)).filter((n) => n.values && n.short && (item.type !== "insurance" || n.rule === ENTIRE_STAY)) : [];
    return verdict([...short, { level: "unsure", text: "The photo or scan is too blurry, dark or cropped to read.", next: "Upload a clearer one, taken in good light with every corner showing." }]);
  }
  const wrong = typeNotes(item, d.reading);
  if (wrong.length) return verdict(wrong);
  const f: Fields = { ...d.reading.fields, ...d.corrections }, r = d.reading, notes = pageNotes(item, r);
  if (r.flags.includes("severalNames") && !["insurance", "hotel", "flight"].includes(item.type)) notes.push({ level: "unsure", text: "It shows more than one name.", next: "Upload documents that belong only to you." });
  if (item.type === "passport") notes.push(...passportNotes(r, f, c));
  else {
    notes.push(...nameNotes(r, f, d.text, c, item));
    notes.push(...(item.type === "insurance" ? insuranceNotes(r, f, c) : otherNotes(item, r, f, c)));
  }
  return verdict(notes);
}

/** Checks every document together, because names are compared with the passport. */
export function checkAll(items: ChecklistItem[], docs: DocInput[], trip: Trip, today: string): Map<string, Verdict> {
  const run = (list: DocInput[]) => {
    const p = list.find((d) => d.itemId === "passport"), ok = p && p.reading.typeCheck === "ok";
    const ctx: Ctx = { trip, today, passportName: ok ? (p.corrections.name ?? p.reading.fields.name) || null : null };
    return new Map(list.flatMap((d) => { const item = items.find((i) => i.id === d.itemId); return item ? [[d.itemId, checkDocument(item, d, ctx)] as const] : []; }));
  };
  const asRead = run(docs.map((d) => ({ ...d, corrections: {} }))), corrected = run(docs);
  // A correction can never turn a result into "good", here or on another document.
  for (const [id, v] of corrected)
    if (v.result === "good" && asRead.get(id)!.result !== "good")
      corrected.set(id, { result: "unsure", notes: [{ level: "unsure", text: "This is fine only with the details you corrected, which we can't confirm.", next: "Check your correction against the document and the official checklist, or upload a clearer copy." }] });
  return corrected;
}
