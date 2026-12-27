export type DocType = "passport" | "letter" | "insurance" | "flight" | "hotel" | "payslip" | "bank" | "itr" | "business" | "income" | "studentId";
export type FieldKey = "name" | "dob" | "issueDate" | "expiryDate" | "start" | "end" | "balance" | "cover";
export type Fields = Partial<Record<FieldKey, string>>;

/** Everything the rules need, taken from the text once. */
export type Reading = {
  fields: Fields;
  typeCheck: "ok" | "wrong" | "unknown" | "mixed";
  looksLike?: DocType;
  /** Page numbers printed on the pages, such as "Page 2 of 3". */
  pagesSeen: number[];
  pagesTotal: number;
  pageCount: number;
  /** Short yes/no findings, such as "noObjection". */
  flags: string[];
  /** Dates, months or years found, depending on the document. */
  found: string[];
  insurer?: string;
  currency?: string;
};
export type Trip = { departDate: string; returnDate: string; workStatus: string };
export type Result = "good" | "fix" | "unsure";
/** `short`, `values` and `rule` are for the fix list: the problem in a few words, both values, and the official words. */
export type Note = { level: "fix" | "unsure"; text: string; next: string; short?: string; values?: { label: string; value: string }[]; rule?: string };
export type Verdict = { result: Result; notes: Note[] };

export const DOC_NAMES: Record<DocType, string> = {
  passport: "a passport", letter: "an introduction letter", insurance: "travel insurance", flight: "a flight reservation", hotel: "a hotel confirmation",
  payslip: "a salary slip", bank: "a bank statement", itr: "an ITR-V or tax return acknowledgement", business: "proof of business ownership",
  income: "proof of income", studentId: "a student ID card",
};
export const FIELD_LABELS: Record<FieldKey, string> = {
  name: "Name", dob: "Date of birth", issueDate: "Issue date", expiryDate: "Expiry date", start: "Start date", end: "End date", balance: "Closing balance", cover: "Medical cover",
};
export const FIELDS_FOR: Record<DocType, FieldKey[]> = {
  passport: ["name", "dob", "issueDate", "expiryDate"], letter: ["name", "start", "end"], insurance: ["name", "start", "end", "cover"], flight: ["name", "start", "end"], hotel: ["name", "start", "end"],
  payslip: ["name"], bank: ["name", "start", "end", "balance"], itr: ["name"], business: ["name"], income: ["name"], studentId: ["name"],
};
const OWN_LABELS: Partial<Record<DocType, Fields>> = {
  flight: { start: "Flight out", end: "Flight back" }, hotel: { start: "Check-in", end: "Check-out" }, letter: { start: "Leave starts", end: "Leave ends" },
  insurance: { start: "Cover starts", end: "Cover ends" },
};
export const labelFor = (type: DocType, k: FieldKey): string => OWN_LABELS[type]?.[k] ?? FIELD_LABELS[k];
export const isDateField = (k: FieldKey) => ["dob", "issueDate", "expiryDate", "start", "end"].includes(k);
