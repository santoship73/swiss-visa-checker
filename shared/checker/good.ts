// What stands behind a "good" result. Each line is something the rules really compared, so keep it in step with rules.ts.
import { route, selfChecks, type ChecklistItem } from "../routes/switzerland-india-tourist";
import { isDate, showDate } from "./dates";
import type { Reading, Trip } from "./types";

const month = (m: string) => showDate(`${m}-01`).split(" ").slice(1).join(" ");
const year = (y: string) => `${y}-${String(+y + 1).slice(2)}`;

/** Only for a document whose result is good. It uses what was read, never what the traveller typed. */
export function whatWasChecked(item: ChecklistItem, r: Reading, trip: Trip): string[] {
  const f = r.fields, on = (d?: string) => (isDate(d) ? showDate(d) : ""), dates = `${on(trip.departDate)} to ${on(trip.returnDate)}`, has = (x: string) => r.flags.includes(x);
  const out = item.type === "passport" ? [] : ["Your name matches your passport"];
  switch (item.type) {
    case "passport": out.push(`It's valid until ${on(f.expiryDate)}, at least ${route.passport.monthsAfterReturn} months after you return`, `It was issued on ${on(f.issueDate)}, within the last ${route.passport.issuedWithinYears} years`, "It's an Indian passport", "The printed name and dates match the coded lines at the bottom"); break;
    case "letter": out.push(`Its dates match your trip, ${dates}`, "It says there's no objection to the trip", "It gives the purpose of the trip"); if (item.id === "letter") out.push("It gives your position and how long you've worked there"); break;
    case "insurance": out.push(`It covers your whole trip, ${dates}`, `Medical cover is EUR ${Number(f.cover).toLocaleString("en-US")}, and the minimum is EUR 30,000`, "It includes repatriation and emergency medical treatment", has("schengen") ? "It covers the Schengen countries" : "It covers travel worldwide", `The insurer, ${r.insurer}, is on the embassy's approved list`); break;
    case "flight": out.push(`It shows flights on both your travel dates, ${on(trip.departDate)} and ${on(trip.returnDate)}`); break;
    case "hotel": out.push(`There's a booking for every night of your trip, ${dates}`); break;
    case "payslip": out.push(`These are 3 months in a row: ${r.found.slice(-3).map(month).join(", ")}`, "They're recent enough"); break;
    case "bank": out.push(`It covers at least 3 months, ${on(f.start)} to ${on(f.end)}`, "It's recent enough", "It shows a closing balance"); if (has("salary") && item.id === "bank" && trip.workStatus === "employed") out.push("Your salary is paid into this account"); if (item.id === "pension") out.push("It shows a pension payment"); break;
    case "itr": out.push(`It covers the last 2 assessment years, ${r.found.map(year).join(" and ")}`, "Each year has the ITR-V or Acknowledgement"); break;
    case "business": out.push(has("gst") ? "It's a GST Registration with annex A and B" : "It looks like proof of business ownership"); break;
    case "studentId": out.push("It looks like a student ID card");
  }
  if (r.pagesTotal) out.push(r.pagesTotal > 1 ? `All ${r.pagesTotal} pages are there` : "The one page is there");
  return out;
}

const GROUP: Partial<Record<ChecklistItem["type"], string>> = { passport: "Passport", insurance: "Travel insurance", payslip: "Financial documents", bank: "Financial documents", itr: "Financial documents", business: "Financial documents" };
/** What the traveller must still check. No paper is ever shown as good without at least one of these. */
export function checkYourself(item: ChecklistItem): string[] {
  const out = selfChecks.filter((s) => s.group === (item.id === "letter" ? "Introduction letter" : GROUP[item.type])).map((s) => s.text);
  if (item.id === "school-letter") out.push("It's the original, from your own school, college or university.");
  if (item.type === "flight") out.push("It names everyone travelling with you.");
  if (item.type === "hotel") out.push("It's a confirmed booking, not a quote or a saved search.");
  if (item.type === "bank") out.push("The balance is enough for your trip. We don't judge the amount.");
  if (item.type === "studentId") out.push("It's a clear copy of your own card, and it's still valid.");
  return out;
}
