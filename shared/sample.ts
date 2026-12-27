// Made-up papers for "Try a sample". They never touch the server or anyone's uploads,
// but they go through the same reader and checker as real papers.
import { showDate } from "./checker/dates";
import { mrzDigit, readDetails } from "./checker/extract";
import { checkAll } from "./checker/rules";
import { checkYourself, whatWasChecked } from "./checker/good";
import type { DocType, Verdict } from "./checker/types";
import { itemsFor } from "./routes/switzerland-india-tourist";

export const SAMPLE_TRIP = { departDate: "2027-05-04", returnDate: "2027-05-14", workStatus: "employed" as const };
/** The sample always behaves as if it were this day, so it never goes out of date. */
const SAMPLE_TODAY = "2027-03-01";
const TRAVELLER = "ANANYA VERMATEST";

export type SampleId = "flight" | "hotel" | "insurance" | "letter" | "passport";
export type SamplePaper = { id: SampleId; title: string; start: string; end: string };
export const samplePapers: SamplePaper[] = [
  { id: "flight", title: "Flight", start: "2027-05-04", end: "2027-05-14" },
  { id: "hotel", title: "Hotel", start: "2027-05-04", end: "2027-05-14" },
  { id: "insurance", title: "Insurance", start: "2027-05-04", end: "2027-05-12" }, // the one planted mistake
  { id: "letter", title: "Leave letter", start: "2027-05-04", end: "2027-05-14" },
  { id: "passport", title: "Passport", start: "2021-08-15", end: "2031-08-14" },
];

const yymmdd = (iso: string) => iso.slice(2).replace(/-/g, "");
const slashes = (iso: string) => iso.split("-").reverse().join("/");
/** A made-up passport page, as the reader would see it. */
export function passportText({ given = "ANANYA", sur = "VERMATEST", dob = "1990-04-12", issue = "2021-08-15", expiry = "2031-08-14", codedExpiry = "" } = {}) {
  const b = yymmdd(dob), e = yymmdd(codedExpiry || expiry);
  return `REPUBLIC OF INDIA PASSPORT\nSurname Passport No.\n${sur} Z0000017\nGiven Name(s)\n${given}\nNationality Sex Date of Birth\nINDIAN F ${slashes(dob)}\nDate of Issue Date of Expiry\n${slashes(issue)} ${slashes(expiry)}\nP<IND${sur}<<${given}<<<<<<<<<<<<<<<\nZ0000017<3IND${b}${mrzDigit(b)}F${e}${mrzDigit(e)}<<<<<<<<<<<<<<00`;
}

function paperText({ id, start, end }: SamplePaper): string {
  const from = start ? showDate(start) : "", to = end ? showDate(end) : "";
  switch (id) {
    case "passport": return passportText({ issue: start, expiry: end });
    case "flight": return `FLIGHT RESERVATION\nBooking reference: MADEUP\nPassenger: ${TRAVELLER}\nDelhi (DEL) to Zurich (ZRH) departure ${from}\nZurich (ZRH) to Delhi (DEL) departure ${to}`;
    case "hotel": return `HOTEL BOOKING CONFIRMATION\nMade-up Hotel, Lucerne\nGuest name: ${TRAVELLER}\nCheck-in: ${from}\nCheck-out: ${to}`;
    case "insurance": return `TRAVEL INSURANCE CERTIFICATE\nBajaj Allianz General Insurance Co. Ltd\nInsured name: ${TRAVELLER}\nPolicy period: ${from} to ${to}\nMedical expenses sum insured: EUR 50,000\nValid in: Schengen countries\nCovers medical repatriation, urgent medical attention and emergency hospital treatment`;
    case "letter": return `MADEUP COMPANY PRIVATE LIMITED\nTo whom it may concern\nThis is to certify that Ms Ananya Vermatest has been working with us as a Senior Analyst since June 2019.\nWe have no objection to her trip to Switzerland for tourism from ${from} to ${to}.\nHuman Resources`;
  }
}
export function checkSample(papers: SamplePaper[]): Map<SampleId, Verdict> {
  const docs = papers.map((p) => { const text = paperText(p); return { itemId: p.id, reading: readDetails(p.id as DocType, [text]).dmy, corrections: {}, text: p.id === "passport" ? "" : text }; });
  return checkAll(itemsFor("employed"), docs, SAMPLE_TRIP, SAMPLE_TODAY) as Map<SampleId, Verdict>;
}
/** Why a good sample paper is good, in the same words as real papers. */
export function sampleReasons(p: SamplePaper) {
  const item = itemsFor("employed").find((i) => i.id === p.id)!;
  return { checked: whatWasChecked(item, readDetails(p.id as DocType, [paperText(p)]).dmy, SAMPLE_TRIP), yourself: checkYourself(item) };
}
