// Copied from the Embassy of Switzerland's own checklist. Recheck the source before each test round,
// then update dateChecked. If anything changed, also change version and whatChanged.
import type { DocType } from "../checker/types";

export type WorkStatus = "employed" | "self-employed" | "retired" | "student" | "other";
export type ChecklistItem = {
  id: string;
  title: string;
  /** What to upload; "unlisted" means the official checklist doesn't say. */
  type: DocType | "unlisted";
  for?: WorkStatus[];
  rules: string[];
  help?: string;
};
export type SelfCheck = { id: string; group: string; text: string; for?: WorkStatus[] };

export const SOURCE = "https://www.schweiz-indien.eda.admin.ch/dam/en/eda-cms/Ge-fqqWRnxrs/Checklist_Tourist-EN.pdf";
export const INSURER_SOURCE = "https://www.schweiz-indien.eda.admin.ch/dam/en/eda-cms/Eklvc9kJbdXK/Approved-List-Travel_Insurance_CompaniesEN.pdf";

export const route = {
  id: "in-in-ch-tourism",
  nationality: "India",
  residence: "India",
  destination: "Switzerland",
  purpose: "Tourism",
  title: "Switzerland tourist visa, for Indian citizens living in India",
  source: SOURCE,
  sourceName: "Embassy of Switzerland to India and Bhutan, Checklist for Schengen Visa: Tourist (December 2026)",
  dateChecked: "2026-12-25",
  version: "2026-12",
  whatChanged: "",
  processing: {
    text: "The Swiss State Secretariat for Migration says a decision is generally taken within 15 days of accepting an application. In exceptional cases, it can take up to 30 or 60 days. It advises applying at least two months before travelling.",
    source: "https://www.sem.admin.ch/sem/en/home/themen/einreise/faq.html",
  },
  passport: { monthsAfterReturn: 3, issuedWithinYears: 10 },
  insurance: { minimumEuro: 30000 },
} as const;

export const items: ChecklistItem[] = [
  { id: "passport", title: "Passport", type: "passport",
    rules: ["Issued within the last 10 years", "Valid for at least 3 months after the scheduled return", "At least two blank pages", "Not handwritten, and no observations regarding the front page"],
    help: "Upload the page with your photo, including the two coded lines at the bottom." },
  { id: "letter", title: "Introduction letter", type: "letter", for: ["employed", "self-employed", "retired", "other"],
    rules: ["On a business letterhead from the employer or company", "Signed and stamped by HR or directorate, mentioning position and duration of service", "‘No objection statement’ regarding the planned trip", "Mentions travel dates and purpose of trip"] },
  { id: "school-letter", title: "Introduction letter from your school, college or university", type: "letter", for: ["student"],
    rules: ["Students above 16: introduction letter of the School/College/University"] },
  { id: "student-id", title: "Student ID card", type: "studentId", for: ["student"], rules: ["Students above 16: copy of the student college ID card"] },
  { id: "insurance", title: "Travel insurance", type: "insurance",
    rules: ["From the embassy's list of approved Indian travel insurances", "Minimum coverage of 30,000 Euro per person", "Covers repatriation for medical reasons, urgent medical attention and/or emergency hospital treatment", "Covers the entire stay within the Schengen territory"],
    help: "Applying for a six-month or one-year multiple visa? A policy covering the first journey is enough." },
  { id: "flight", title: "Flight reservation", type: "flight", rules: ["With names of all travellers"] },
  { id: "hotel", title: "Proof of accommodation", type: "hotel", rules: ["Confirmation of hotel reservations, package tours, advance payments"],
    help: "Staying in several places? Choose all the confirmations together." },
  { id: "payslips", title: "Salary slips", type: "payslip", for: ["employed"], rules: ["Last 3 months salary slips"], help: "Choose all three slips together." },
  { id: "bank", title: "Bank statements", type: "bank", for: ["employed", "self-employed"],
    rules: ["Last 3 months personal bank account statements", "If employed: the account in which the salary is credited"], help: "Upload every page, with the page numbers showing." },
  { id: "pension", title: "Pension bank statement", type: "bank", for: ["retired"], rules: ["Personal pension bank statement for the last 3 months"], help: "Upload every page, with the page numbers showing." },
  { id: "itr", title: "Income tax returns", type: "itr", for: ["employed", "self-employed"],
    rules: ["Personal ITR for the last 2 assessment years", "Only the ITR-V (Verification Form) or Acknowledgement is accepted"], help: "Choose both years together." },
  { id: "business", title: "Proof of business ownership", type: "business", for: ["self-employed"],
    rules: ["Business registration certificate, GST Registration with annex A & B, Partnership Deed, proof of proprietorship or other proof of ownership"] },
  { id: "income", title: "Proof of regular income", type: "income", for: ["retired"], rules: ["Proof of regular income generated by ownership of property or business"] },
  { id: "funds", title: "Proof of financial status", type: "unlisted", for: ["student", "other"],
    rules: ["The official checklist lists financial documents only for employed, self-employed and retired applicants"] },
];

export const selfChecks: SelfCheck[] = [
  { id: "blank-pages", group: "Passport", text: "It has at least two blank pages." },
  { id: "not-handwritten", group: "Passport", text: "It isn't handwritten, and has no observations about the front (photo) page." },
  { id: "photo-look", group: "Photo", text: "One passport-size photo, 35 to 40 mm wide, with a white background, taken in the last 6 months." },
  { id: "photo-original", group: "Photo", text: "It's an original print, not copied or scanned, and is pasted on the form, not stapled or pinned." },
  { id: "form", group: "Visa application form", text: "It's completed, and signed by you." },
  { id: "letter-signed", group: "Introduction letter", for: ["employed", "self-employed", "retired", "other"], text: "It's the original, on business letterhead, signed and stamped by HR or the directorate." },
  { id: "insurer-age", group: "Travel insurance", text: "Your age is within the limit shown for your insurer on the embassy's approved list." },
  { id: "intra-schengen", group: "Travel", text: "If you're moving between Schengen countries, you have proof such as flights, a train itinerary or car rental." },
  { id: "bank-stamped", group: "Financial documents", text: "They're originals, in A4 format, with the bank's stamp and signature." },
  { id: "order", group: "Putting it together", text: "Documents are in the order of the official checklist, with nothing stapled." },
  { id: "fee", group: "Putting it together", text: "You have the visa fee ready: EUR 90 for adults." },
];

/** Names from the embassy's approved list, January 2026. */
export const approvedInsurers: [name: string, pattern: RegExp][] = [
  ["Acko", /\backo\b/i], ["Aditya Birla Health", /aditya birla health/i], ["Bajaj Allianz", /bajaj allianz/i], ["Care Health", /\bcare health/i],
  ["Cholamandalam MS", /cholamandalam/i], ["Go Digit", /\bgo ?digit/i], ["HDFC ERGO", /hdfc ergo/i], ["ICICI Lombard", /icici lombard/i],
  ["IFFCO-Tokio", /iffco[- ]?tokio/i], ["Manipal Cigna", /manipal ?cigna/i], ["Niva Bupa", /niva bupa/i], ["National Insurance", /\bnational insurance co/i],
  ["New India Assurance", /new india assurance/i], ["Oriental Insurance", /oriental insurance/i], ["Reliance General", /reliance general/i],
  ["Royal Sundaram", /royal sundaram/i], ["SBI General", /sbi general/i], ["Star Health", /star health/i], ["Tata AIG", /tata[- ]?aig/i],
  ["United India", /united india insurance/i], ["Universal Sompo", /universal sompo/i], ["Future Generali", /future generali/i],
  ["Zuno General", /zuno general/i], ["Zurich Kotak", /zurich kotak/i],
];

export const applies = (x: { for?: WorkStatus[] }, w: WorkStatus) => !x.for || x.for.includes(w);
export const itemsFor = (w: WorkStatus) => items.filter((i) => applies(i, w));
export const selfChecksFor = (w: WorkStatus) => selfChecks.filter((s) => applies(s, w));
export const isSupported = (t: { nationality: string; residence: string; destination: string; purpose: string }) =>
  t.nationality === route.nationality && t.residence === route.residence && t.destination === route.destination && t.purpose === route.purpose;
