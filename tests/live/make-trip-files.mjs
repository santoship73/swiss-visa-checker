// Made-up papers for a trip from 4 to 14 May 2027. Everybody and everything here is fictional.
// Usage: node tests/live/make-trip-files.mjs <output folder outside the project> <part1 files folder>
import { createCanvas } from "@napi-rs/canvas";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
const out = resolve(process.argv[2]); if ((out + "/").startsWith(resolve(".") + "/")) throw new Error("Give an output folder outside the project"); mkdirSync(out, { recursive: true });
const who = "Ananya Vermatest", S = "SPECIMEN FOR TESTING";
async function pdf(name, lines) { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([595, 842]); lines.forEach((t, i) => p.drawText(t, { x: 40, y: 790 - i * 24, size: 11, font: f })); writeFileSync(join(out, name), Buffer.from(await d.save())); }
const insurance = (...dates) => ["TRAVEL INSURANCE CERTIFICATE - " + S, "Insurer: Bajaj Allianz General Insurance Co. Ltd", "Insured name: " + who, ...dates, "Medical expenses sum insured: EUR 50,000", "Valid in: all Schengen countries", "Covers repatriation for medical reasons, urgent medical attention", "and emergency hospital treatment."];
function photo(name, lines, blur) {
  const c = createCanvas(2600, 1950), g = c.getContext("2d"); g.fillStyle = "#8d8172"; g.fillRect(0, 0, 2600, 1950); if (blur) g.filter = `blur(${blur}px)`;
  g.translate(1300, 975); g.rotate(0.02); g.fillStyle = "#f7f6f2"; g.fillRect(-1050, -700, 2100, 1400); g.fillStyle = "#222"; g.font = "52px Helvetica"; lines.forEach((t, i) => g.fillText(t, -950, -560 + i * 120)); writeFileSync(join(out, name), c.toBuffer("image/jpeg", 80));
}
copyFileSync(join(process.argv[3], "d7-ready.png"), join(out, "1-passport.png"));
await pdf("2-leave-letter.pdf", ["MADEUP TECH PRIVATE LIMITED", "To whom it may concern", `This is to certify that Ms ${who} has worked with us as Senior Analyst since 03 June 2019.`, "We have no objection to the planned trip to Switzerland from 04 May 2027 to 14 May 2027 for tourism.", "Yours sincerely, Human Resources"]);
await pdf("3-flight.pdf", ["FLIGHT RESERVATION - " + S, "Booking reference: MADEUP", "Passenger: " + who, "04 May 2027  Bengaluru to Zurich  Departure 02:10", "14 May 2027  Zurich to Bengaluru  Departure 10:15"]);
await pdf("4-hotel.pdf", ["HOTEL CONFIRMATION - " + S, "Madeup Alpine Hotel", "Guest name: " + who, "Check-in: 04 May 2027", "Check-out: 14 May 2027"]);
const ends = (d) => insurance(`Policy period: 04 May 2027 to ${d} May 2027`);
await pdf("5-insurance-ends-12-may.pdf", ends(12)); await pdf("insurance-ends-14-may.pdf", ends(14)); await pdf("insurance-two-end-dates.pdf", insurance("Policy period: 04 May 2027 to 12 May 2027", "Expiry date: 14 May 2027")); await pdf("insurance-no-dates.pdf", insurance("Policy period: see schedule"));
photo("insurance-sharp-photo-ends-12-may.jpg", ends(12), 0); for (const b of [4, 5, 6, 8]) photo(`insurance-soft-${b}.jpg`, ends(12), b); photo("insurance-blurry-photo.jpg", ends(14), 13);
// Flight, hotel and leave letter: clear but wrong, and unclear.
const letter = (d) => ["MADEUP TECH PRIVATE LIMITED", "To whom it may concern", `This is to certify that Ms ${who} has worked with us as Senior Analyst since 03 June 2019.`, `We have no objection to the planned trip to Switzerland ${d} for tourism.`, "Yours sincerely, Human Resources"];
const flight = (...d) => ["FLIGHT RESERVATION - " + S, "Booking reference: MADEUP", "Passenger: " + who, ...d], hotel = (...d) => ["HOTEL CONFIRMATION - " + S, "Madeup Alpine Hotel", "Guest name: " + who, ...d];
await pdf("letter-ends-12-may.pdf", letter("from 04 May 2027 to 12 May 2027")); await pdf("letter-two-dates.pdf", [...letter("from 04 May 2027 to 14 May 2027"), "Leave approved: 04 May 2027 to 12 May 2027"]);
await pdf("flight-back-12-may.pdf", flight("04 May 2027  Bengaluru to Zurich  Departure 02:10", "12 May 2027  Zurich to Bengaluru  Departure 10:15")); await pdf("flight-one-way.pdf", flight("04 May 2027  Bengaluru to Zurich  Departure 02:10"));
await pdf("hotel-until-12-may.pdf", hotel("Check-in: 04 May 2027", "Check-out: 12 May 2027")); await pdf("hotel-two-check-outs.pdf", hotel("Check-in: 04 May 2027", "Check-out: 12 May 2027", "Check-out: 14 May 2027")); photo("hotel-blurry-photo.jpg", hotel("Check-in: 04 May 2027", "Check-out: 14 May 2027"), 13);
