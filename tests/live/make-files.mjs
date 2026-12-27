// Makes invented documents for the Must cases. Everybody and everything here is fictional.
// Usage: node tests/live/make-files.mjs <output folder outside the project>
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Document, Packer, Paragraph } from "docx";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const out = resolve(process.argv[2] ?? "");
if (!process.argv[2] || (out + "/").startsWith(resolve(".") + "/")) throw new Error("Give an output folder outside the project");
mkdirSync(out, { recursive: true });
const F = "/System/Library/Fonts/Supplemental/";
GlobalFonts.registerFromPath(F + "Arial.ttf", "Doc");
GlobalFonts.registerFromPath(F + "Courier New Bold.ttf", "Mrz");

const digit = (s) => { // ICAO 9303 check digit
  const w = [7, 3, 1];
  return String([...s].reduce((t, c, i) => t + (c === "<" ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55) * w[i % 3], 0) % 10);
};
const TODAY = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const show = (iso) => `${iso.slice(8)} ${M[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const slash = (iso) => iso.split("-").reverse().join("/");
const code = (iso) => iso.slice(2).replace(/-/g, "");
function passport({ given = "ANANYA", sur = "VERMATEST", dob = "1990-04-12", issue = "2021-08-15", expiry = "2031-08-14" } = {}) {
  const num = "Z0000017<", l1 = `P<IND${sur}<<${given}`.padEnd(44, "<"), b = code(dob), e = code(expiry);
  let l2 = num + digit(num) + "IND" + b + digit(b) + "F" + e + digit(e) + "<".repeat(14) + "0";
  l2 += digit(l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 43));
  const c = createCanvas(2000, 1400), g = c.getContext("2d");
  g.fillStyle = "#eef1e6"; g.fillRect(0, 0, 2000, 1400);
  g.fillStyle = "#b9c4cc"; g.fillRect(80, 220, 480, 620);
  g.fillStyle = "#1b1b1b"; g.font = "44px Doc";
  g.fillText("REPUBLIC OF INDIA   SPECIMEN - MADE UP FOR TESTING", 80, 120);
  const row = (label, val, x, y) => { g.font = "28px Doc"; g.fillText(label, x, y); g.font = "48px Doc"; g.fillText(val, x, y + 58); };
  row("Passport No.", "Z0000017", 1450, 250); row("Surname", sur, 640, 250);
  row("Given Name(s)", given, 640, 390); row("Nationality", "INDIAN", 640, 530); row("Sex", "F", 1100, 530);
  row("Date of Birth", slash(dob), 1450, 530); row("Place of Issue", "BENGALURU", 640, 670);
  row("Date of Issue", slash(issue), 640, 810); row("Date of Expiry", slash(expiry), 1450, 810);
  g.font = "66px Mrz"; g.fillText(l1, 80, 1180); g.fillText(l2, 80, 1280);
  return c;
}
// Puts the page on a desk, slightly tilted, unevenly lit and noisy, at 12 megapixels like a phone photo.
function photo(page, { turn = 0, blur = 0, dark = 0, glare = false, crop = 0, w = 4032, h = 3024 } = {}) {
  const c = createCanvas(w, h), g = c.getContext("2d");
  g.fillStyle = "#6b4f3a"; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate((1.5 * Math.PI) / 180);
  const s = Math.min((w * 0.86) / page.width, (h * 0.86) / page.height);
  if (blur) g.filter = `blur(${blur}px)`;
  g.drawImage(page, (-page.width * s) / 2, (-page.height * s) / 2 + crop * h, page.width * s, page.height * s); g.restore();
  if (glare) { const q = g.createRadialGradient(w * 0.68, h * 0.62, 0, w * 0.68, h * 0.62, w * 0.3); q.addColorStop(0, "#fff"); q.addColorStop(0.6, "rgba(255,255,255,.97)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  if (dark) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(0, 0, w, h); }
  const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, "rgba(255,240,210,.18)"); l.addColorStop(1, "rgba(0,0,0,.35)");
  g.fillStyle = l; g.fillRect(0, 0, w, h);
  const d = g.getImageData(0, 0, w, h); let r = 7;
  for (let i = 0; i < d.data.length; i += 4) { r = (r * 1103515245 + 12345) & 0x7fffffff; const n = ((r >> 16) % 25) - 12; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
  if (!turn) return c;
  const side = turn % 180 !== 0, t = createCanvas(side ? h : w, side ? w : h), q = t.getContext("2d");
  q.translate(t.width / 2, t.height / 2); q.rotate((turn * Math.PI) / 180); q.drawImage(c, -w / 2, -h / 2);
  return t;
}
const jpg = (c, q = 80) => c.toBuffer("image/jpeg", q);
const save = (n, b) => writeFileSync(join(out, n), b);

const later = [];
const heic = (name, canvas) => { const tmp = join(out, `tmp-${name}.jpg`); writeFileSync(tmp, jpg(canvas, 95)); later.push(new Promise((ok, no) => execFile("sips", ["-s", "format", "heic", "-s", "formatOptions", "70", tmp, "--out", join(out, name)], (e) => { rmSync(tmp); e ? no(e) : ok(); }))); };

// Trip used by every case: 10 May 2027 to 20 May 2027.
const statement = ({ name = "ANANYA VERMATEST", pages = [1, 2, 3], total = 3, from = addDays(TODAY, -95), to = addDays(TODAY, -2) } = {}) => pages.map((p) => [
  "MADEUP BANK LTD - SPECIMEN FOR TESTING", "Account statement", `Account holder: ${name}`, "Account number: XXXXXX0042", `Statement period: ${show(from)} to ${show(to)}`, `Page ${p} of ${total}`,
  "Date          Description                     Amount        Balance",
  ...Array.from({ length: 10 }, (_, i) => `${show(addDays(from, (p - 1) * 30 + i * 3))}   ${i === 4 ? "SALARY CREDIT MADEUP TECH" : "Transfer ref " + (1000 + i)}     ${1500 + i * 10}.00     ${240000 + p * 1000 + i}.00`),
  p === total ? "Closing balance: INR 2,43,011.00" : "Continued on next page"]);
const insurance = ({ name = "Ananya Vermatest", from = "09 May 2027", to = "21 May 2027" } = {}) => [["TRAVEL INSURANCE CERTIFICATE - SPECIMEN FOR TESTING", "Insurer: Bajaj Allianz General Insurance Co. Ltd", "Policy number: MADEUP-001", `Insured name: ${name}`, `Policy period: ${from} to ${to}`,
  "Medical expenses sum insured: EUR 50,000", "Valid in: all Schengen countries", "Covers repatriation for medical reasons, urgent medical attention", "and emergency hospital treatment."]];
const flight = [["FLIGHT RESERVATION - SPECIMEN FOR TESTING", "Booking reference: MADEUP", "Passenger: VERMATEST/ANANYA MS", "10 May 2027  Bengaluru to Zurich  Departure 02:10  Arrival 08:30", "20 May 2027  Zurich to Bengaluru  Departure 10:15  Arrival 23:40"]];
const hotel = [["HOTEL CONFIRMATION - SPECIMEN FOR TESTING", "Madeup Alpine Hotel, Interlaken", "Guest name: Ananya Vermatest", "Check-in: 10 May 2027", "Check-out: 20 May 2027", "1 room, 10 nights"]];
const month = (back) => { const d = new Date(TODAY + "T00:00:00Z"); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - back); return `${M[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const slips = [3, 2, 1].map((b) => ["MADEUP TECH PRIVATE LIMITED - SPECIMEN", `Payslip for ${month(b)}`, "Employee name: Ananya Vermatest", "Basic 50,000    HRA 20,000", "Gross 90,000    Deductions 5,000", "Net pay 85,000"]);
const ay = +TODAY.slice(0, 4) - (TODAY.slice(5) < "04-01" ? 1 : 0);
const itr = [ay, ay - 1].map((y) => ["INDIAN INCOME TAX RETURN ACKNOWLEDGEMENT - SPECIMEN", `Assessment Year: ${y}-${String(y + 1).slice(2)}`, "Name: ANANYA VERMATEST", "Total income 10,00,000"]);

async function pdf(name, pages, pad = 0) {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) { const p = d.addPage([595, 842]); lines.forEach((t, i) => p.drawText(t, { x: 40, y: 790 - i * 24, size: 11, font: f })); }
  let b = Buffer.from(await d.save());
  if (pad) b = Buffer.concat([b, Buffer.from("\n%"), Buffer.alloc(pad - b.length - 2, 0x20)]);
  save(name, b);
}
async function scan(name, pages) {
  const d = await PDFDocument.create();
  for (const lines of pages) {
    const c = createCanvas(1654, 2339), g = c.getContext("2d");
    g.fillStyle = "#f7f6f2"; g.fillRect(0, 0, 1654, 2339); g.fillStyle = "#222"; g.font = "31px Doc"; g.rotate(0.006);
    lines.forEach((t, i) => g.fillText(t, 110, 150 + i * 66));
    d.addPage([595, 842]).drawImage(await d.embedJpg(jpg(c, 70)), { x: 0, y: 0, width: 595, height: 842 });
  }
  save(name, Buffer.from(await d.save()));
}
const letter = ["MADEUP TECH PRIVATE LIMITED", "To whom it may concern", "This is to certify that Ms Ananya Vermatest has worked with us as Senior Analyst since 03 June 2019.",
  "We have no objection to the planned trip to Switzerland from 10 May 2027 to 20 May 2027 for tourism.", "Yours sincerely, Human Resources"];

const good = passport();
save("d7-ready.png", good.toBuffer("image/png"));
// Starter files: 5 correct, 5 with one deliberate mistake.
save("good-passport.jpg", jpg(photo(good)));
await scan("good-bank.pdf", statement());
await pdf("good-insurance.pdf", insurance());
await pdf("good-flight.pdf", flight);
save("good-letter.docx", await Packer.toBuffer(new Document({ sections: [{ children: letter.map((t) => new Paragraph(t)) }] })));
save("bad-expired-passport.jpg", jpg(photo(passport({ issue: "2015-03-20", expiry: "2025-03-19" }))));
await pdf("bad-name-bank.pdf", statement({ name: "ANANYA SHARMATEST" }));
await pdf("bad-missing-page-bank.pdf", statement({ pages: [1, 3] }));
await pdf("bad-wrong-document.pdf", slips.slice(0, 1));
save("expired-2024-passport.jpg", jpg(photo(passport({ issue: "2014-03-20", expiry: "2024-03-19" }))));
save("bad-unreadable-passport.jpg", jpg(photo(good, { blur: 34 })));
// The rest of a complete application.
await pdf("good-hotel.pdf", hotel); await pdf("good-payslips.pdf", slips); await pdf("good-itr.pdf", itr);
save("good-letter.txt", letter.join("\n"));
// Photos
heic("d4-passport.heic", photo(good)); heic("d3-sideways.heic", photo(good, { turn: 90 }));
save("d3-upside-down.jpg", jpg(photo(good, { turn: 180 })));
save("d2-soft-blur.jpg", jpg(photo(good, { blur: 9 }))); save("d2-dark.jpg", jpg(photo(good, { dark: 0.93 })));
save("d2-cropped.jpg", jpg(photo(good, { crop: 0.32 }))); save("d2-glare.jpg", jpg(photo(good, { glare: true })));
// Broken files and sizes
save("d5-empty.pdf", Buffer.alloc(0)); save("d5-program.pdf", Buffer.concat([Buffer.from("MZ\x90\x00", "latin1"), Buffer.alloc(3000)]));
save("d5-damaged.pdf", Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.from("broken ".repeat(300))]));
const FIVE = 5 * 1024 * 1024;
await pdf("d6-exact.pdf", insurance(), FIVE); await pdf("d6-over.pdf", insurance(), FIVE + 1);
// Passport dates. Three months after the return date, 20 May 2027, is 20 August 2027.
for (const [n, expiry] of [["yesterday", addDays(TODAY, -1)], ["today", TODAY], ["day-short", "2027-08-19"], ["exact", "2027-08-20"]])
  save(`d7-${n}.png`, passport({ expiry, issue: addDays(`${+expiry.slice(0, 4) - 10}${expiry.slice(4)}`, 1) }).toBuffer("image/png"));
await pdf("d8-two-ways.pdf", insurance({ from: "03/04/2027", to: "05/06/2027" }));
await pdf("d9-characters.pdf", statement({ name: "ANANYA VERMATE5T" }));
await pdf("d12-initial.pdf", statement({ name: "A VERMATEST" })); await pdf("d12-order.pdf", statement({ name: "VERMATEST ANANYA" }));
await pdf("d12-one-word.pdf", statement({ name: "ANANYA" })); await pdf("d12-spaces.pdf", statement({ name: "ANANYA    VERMATEST" }));
await pdf("d13-other-person.pdf", statement({ name: "ROHAN SAMPLEPUR" }));
await pdf("d14-two-documents.pdf", [...statement(), ...insurance()]);
await pdf("tmp-open.pdf", statement());
const jxa = `ObjC.import('Quartz');function run(a){const d=$.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(a[0]));const o=$.NSMutableDictionary.alloc.init;o.setObjectForKey($('test'),$('kCGPDFContextUserPassword'));o.setObjectForKey($('test'),$('kCGPDFContextOwnerPassword'));if(!d.writeToFileWithOptions($(a[1]),o))throw 'failed'}`;
execFileSync("osascript", ["-l", "JavaScript", "-e", jxa, join(out, "tmp-open.pdf"), join(out, "d1-locked.pdf")]);
rmSync(join(out, "tmp-open.pdf"));
await Promise.all(later);
