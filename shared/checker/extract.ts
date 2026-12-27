// Pulls details out of the text of a document with plain patterns. No AI: words in a document are only ever data.
import { approvedInsurers } from "../routes/switzerland-india-tourist";
import { findDates, findMonths, makeDate, provenOrder, type DateOrder } from "./dates";
import { compareNames, nameParts } from "./names";
import type { DocType, Reading } from "./types";

const HINTS: Record<DocType, { strong: RegExp[]; weak: RegExp[] }> = {
  passport: { strong: [/P\s?<\s?[A-Z]{3}[A-Z< ]{5,}/, /\d{6}\s?\d\s?[MF<]\s?\d{6}\s?\d/], weak: [/passport/i, /republic of india/i, /nationality/i, /place of (issue|birth)/i, /date of expiry/i, /given name/i] },
  bank: { strong: [/statement of account|account statement|bank statement|statement period/i], weak: [/account (number|no|holder)/i, /\bbalance\b/i, /(opening|closing) balance/i, /withdrawal|debit/i, /deposit|credit/i, /\bifsc\b/i, /transaction/i, /\bbank\b/i] },
  payslip: { strong: [/pay\s?slip|salary slip|pay advice/i], weak: [/net (pay|salary)/i, /gross/i, /basic/i, /\bhra\b/i, /provident fund/i, /deductions/i, /earnings/i, /employee (id|code|name|no)/i] },
  itr: { strong: [/\bITR\s?-?\s?V\b/i, /income tax return (verification|acknowledge?ment)/i], weak: [/assessment year/i, /acknowledge?ment number/i, /\bPAN\b/, /total income/i, /income tax/i, /verification/i] },
  insurance: { strong: [/insurance (policy|certificate)|certificate of insurance|travel insurance/i], weak: [/policy (no|number|schedule|period)/i, /sum insured/i, /\binsured\b/i, /cover(age)?\b/i, /medical/i, /repatriation/i, /premium/i] },
  flight: { strong: [/e-?ticket|\bPNR\b|flight (reservation|itinerary|booking|number|no\b|confirmation)/i], weak: [/flight/i, /depart(ure|s)?\b/i, /arriv(al|es)/i, /passenger/i, /airlines?|airways/i, /terminal/i, /booking reference/i] },
  hotel: { strong: [/hotel (reservation|confirmation|booking|voucher)/i, /check-?\s?in[\s\S]*check-?\s?out/i], weak: [/hotel|hostel|apartment|guest ?house/i, /\bguests?\b/i, /\brooms?\b/i, /nights?\b/i, /confirmation|reservation|booking/i] },
  letter: { strong: [/no[- ]?objection/i, /to whom(so)?\s?ever it may concern|introduction letter/i], weak: [/employ(ed|ee|ment)|work(s|ed|ing) (with|for|as|at)|stud(ent|ying)/i, /designation|position/i, /\bleave\b/i, /\b(ltd|limited|llp|company|university|college|school)\b/i, /sincerely|regards|faithfully/i, /human resources|\bHR\b|director|principal|registrar/i, /certify|confirm/i] },
  business: { strong: [/form gst reg|gst(in)? registration|registration certificate|certificate of (incorporation|registration)/i, /partnership deed|udyam|proprietorship/i], weak: [/\bGSTIN\b/i, /trade name/i, /legal name/i, /constitution of business/i, /registration number/i, /proprietor|partners?\b/i] },
  income: { strong: [/rent(al)? (agreement|income|receipt)|lease (deed|agreement)/i, /property tax/i], weak: [/tenant|lessee/i, /landlord|lessor|owner/i, /\brent\b/i, /property/i] },
  studentId: { strong: [/student (id|identity)|identity card/i], weak: [/student/i, /college|university|school/i, /roll (no|number)|enrol/i, /valid (till|until|upto|up to)/i] },
};
const score = (t: DocType, text: string) => HINTS[t].strong.filter((r) => r.test(text)).length * 3 + HINTS[t].weak.filter((r) => r.test(text)).length;
const ranked = (text: string) => (Object.keys(HINTS) as DocType[]).map((t) => ({ t, s: score(t, text) })).sort((a, b) => b.s - a.s);
const ENOUGH = 4;

function checkType(type: DocType, pages: string[]): Pick<Reading, "typeCheck" | "looksLike"> {
  const all = pages.join("\n"), own = score(type, all), top = ranked(all)[0];
  if (own < ENOUGH) return top.s >= ENOUGH ? { typeCheck: "wrong", looksLike: top.t } : { typeCheck: "unknown" };
  // Each page is also checked alone, so a second document hidden in the same file is noticed.
  for (const p of pages) {
    const best = ranked(p)[0];
    if (best.t !== type && best.s >= ENOUGH && score(type, p) < 2) return { typeCheck: "mixed", looksLike: best.t };
  }
  return top.t !== type && top.s >= own + 3 ? { typeCheck: "mixed", looksLike: top.t } : { typeCheck: "ok" };
}

const LABELS: Partial<Record<DocType, string>> = {
  bank: "account holder(?:'s)?(?: name)?|name of (?:the )?account holder|customer name|account name|name", payslip: "employee(?:'s)? name|name of (?:the )?employee|name",
  insurance: "(?:name of (?:the )?)?insured(?: person)?(?:'s)?(?: name)?|traveller(?:'s)?(?: name)?|name", flight: "(?:name of (?:the )?)?passengers?(?: name| \\d)?(?:\\(s\\))?|travell?er(?: name)?|name",
  hotel: "(?:lead |main )?guest(?:s|'s)?(?: names?)?|booked (?:by|for)|name", itr: "name(?: of (?:the )?assessee)?", studentId: "(?:student(?:'s)? )?name",
  business: "legal name(?: of business)?|(?:name of (?:the )?)?(?:proprietor|partner|director|owner)(?: name)?", income: "(?:name of (?:the )?)?(?:landlord|lessor|owner)(?: name)?", letter: "(?:employee |student )?name",
};
function labelledNames(type: DocType, text: string): string[] {
  const label = LABELS[type];
  if (!label) return [];
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(`(?:^|\\n|\\s{2,}|\\|)[ \\t]*(?:${label})[ \\t]*[:\\-][ \\t]*([^\\n|]+)`, "gi"))) {
    const v = m[1].split(/\s{3,}(?=[^\n]*:)|\t|\s\d|\(|\b(?:account|address|passport|date|dob|age|policy|pnr|sex|gender|pan|employee|id|seat|ticket)\b/i)[0].replace(/[^\p{L}\d .,'/-]/gu, "").replace(/\s+/g, " ").trim();
    for (const one of v.split(",").map((x) => x.trim())) if (nameParts(one).join("").length > 1 && nameParts(one).length <= 6 && !out.includes(one)) out.push(one);
  }
  if (!out.length && type === "letter") {
    const m = text.match(/(?:certify that|confirm that|introduce)\s+((?:(?:Mr|Mrs|Ms|Miss|Dr)\.?\s+)?[A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*){0,4})/);
    if (m) out.push(m[1].trim());
  }
  return out;
}

const money = (s: string): string | undefined => {
  let t = s.replace(/\s/g, "").replace(/[.,]+$/, "");
  t = /[.,]\d{2}$/.test(t) ? t.slice(0, -3).replace(/[.,]/g, "") + "." + t.slice(-2) : t.replace(/[.,]/g, "");
  return /^\d+(\.\d\d)?$/.test(t) ? String(+t) : undefined;
};
function range(text: string, order: DateOrder, near: RegExp): [string, string] | null {
  for (const m of text.matchAll(new RegExp(near.source, "gi"))) {
    const d = findDates(text.slice(m.index, m.index! + m[0].length + 90), order);
    if (d.length >= 2 && d[0].iso <= d[1].iso) return [d[0].iso, d[1].iso];
  }
  return null;
}
const after = (text: string, order: DateOrder, near: RegExp): string[] =>
  [...text.matchAll(new RegExp(near.source, "gi"))].flatMap((m) => findDates(text.slice(m.index! + m[0].length, m.index! + m[0].length + 45), order).slice(0, 1).map((d) => d.iso));

/** First and last flight days: booking, birth and arrival dates don't count, unless nothing else is left. */
function flightDays(text: string, order: DateOrder): string[] {
  const all = findDates(text, order).map((d) => ({ iso: d.iso, before: text.slice(Math.max(0, d.index - 30), d.index).split("\n").pop()! }));
  const real = all.filter((d) => !/(booked|booking date|issued?|print(ed)?|generated|birth|dob)\b[^\n]*$/i.test(d.before)), out = real.filter((d) => !/arriv\w*[^\n]*$/i.test(d.before));
  const uniq = (l: typeof all) => [...new Set(l.map((d) => d.iso))].sort();
  return uniq(out).length >= 2 ? uniq(out) : uniq(real);
}
/** "10 May 2027 to 20 May 2027", "10 May to 20 May 2027" or "10 to 20 May 2027". If there are several, the latest. */
function dateSpans(text: string, order: DateOrder): { at: number; span: [string, string] }[] {
  const d = findDates(text, order), out: { at: number; span: [string, string] }[] = [], join = "\\s*(?:to|till|until|and|through|[-–])\\s*(?:the\\s+)?";
  for (let i = 1; i < d.length; i++) if (new RegExp(`^${join}$`, "i").test(text.slice(d[i - 1].index + d[i - 1].raw.length, d[i].index)) && d[i - 1].iso <= d[i].iso) out.push({ at: d[i - 1].index, span: [d[i - 1].iso, d[i].iso] });
  const day = "(\\d{1,2})(?:st|nd|rd|th)?", mon = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", at = (m: string) => "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(m.toLowerCase()) + 1;
  for (const m of text.matchAll(new RegExp(`(?<![\\d/.-])${day}(?:\\s+${mon})?${join}${day}\\s+${mon}[\\s,]*(\\d{4})`, "gi"))) {
    const a = makeDate(+m[5], at(m[2] ?? m[4]), +m[1]), b = makeDate(+m[5], at(m[4]), +m[3]);
    if (a && b && a <= b) out.push({ at: m.index, span: [a, b] });
  }
  return out;
}
const dateSpan = (text: string, order: DateOrder) => dateSpans(text, order).map((x) => x.span).sort((x, y) => (x[0] < y[0] ? 1 : -1))[0] ?? null;

/** The dates a policy covers. If the paper shows more than one possibility, none is picked. */
function policyDates(text: string, order: DateOrder): { dates: [string, string] | null; conflict: boolean } {
  const starts = after(text, order, /(policy start|start|commencement|inception|effective) date|valid from/), ends = after(text, order, /(policy end|end|expiry) date|valid (?:to|till|until|upto)/);
  const spans = dateSpans(text, order).filter((x) => !/(trip|travel|journey|flight|stay)[^\n]*$/i.test(text.slice(0, x.at).split("\n").pop()!.slice(-40))).map((x) => x.span);
  let pairs: [string, string][] = spans;
  if (!spans.length && !(starts.length && ends.length)) {
    const s = starts[0] ?? after(text, order, /departure date/)[0], e = ends[0] ?? after(text, order, /return date/)[0];
    if (s && e) pairs = [[s, e]];
    else pairs = [/period|cover(age)? (dates|from)|valid/, /\bfrom\b/].map((near) => range(text, order, near)).filter((x) => !!x).slice(0, 1);
  }
  const s = [...new Set([...starts, ...pairs.map((p) => p[0])])], e = [...new Set([...ends, ...pairs.map((p) => p[1])])];
  if (s.length > 1 || e.length > 1) return { dates: null, conflict: true };
  return { dates: s.length && e.length && s[0] <= e[0] ? [s[0], e[0]] : null, conflict: false };
}

export const mrzDigit = (s: string) => [...s].reduce((t, c, i) => t + (c === "<" ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55) * [7, 3, 1][i % 3], 0) % 10;

function passport(text: string, order: DateOrder, r: Reading) {
  const lines = text.split("\n").map((l) => l.trim());
  // Coded line 2: birth date and expiry date, each followed by a check digit.
  let dob: string | undefined, expiry: string | undefined;
  for (const l of lines) {
    for (const m of l.replace(/\s/g, "").matchAll(/(\d{6})(\d)[MFX<](\d{6})(\d)/g)) {
      if (mrzDigit(m[1]) !== +m[2] || mrzDigit(m[3]) !== +m[4]) continue;
      const iso = (s: string, future: boolean) => {
        const yy = +s.slice(0, 2), y = future ? 2000 + yy : yy > new Date().getUTCFullYear() % 100 ? 1900 + yy : 2000 + yy;
        return findDates(`${y}-${s.slice(2, 4)}-${s.slice(4)}`, "dmy")[0]?.iso;
      };
      dob = iso(m[1], false); expiry = iso(m[3], true);
      if (/IND.{0,2}$/.test(l.replace(/\s/g, "").slice(0, m.index! || 0).slice(-6))) r.flags.push("indian");
    }
  }
  // Coded line 1: SURNAME<<GIVEN<NAMES
  const l1 = lines.map((l) => l.replace(/\s/g, "")).map((l) => l.match(/P<([A-Z]{3})([A-Z<]{5,})/)).find(Boolean);
  const [mrzSur = "", mrzRest = ""] = l1 ? l1[2].split(/<<+/) : [];
  // Printed names sit under their labels.
  const under = (label: RegExp) => {
    const i = lines.findIndex((l) => label.test(l));
    if (i < 0) return "";
    const next = lines.slice(i + 1).find((l) => l) ?? "";
    return next.split(/\s+/).filter((w) => /^[A-Z][A-Z'-]*$/.test(w)).join(" ");
  };
  const sur = under(/surname/i), given = under(/given name/i);
  const joined = (s: string) => nameParts(s).join("");
  if (sur || given) r.fields.name = `${given} ${sur}`.trim();
  else if (l1) r.fields.name = `${mrzRest.split("<")[0]} ${mrzSur.replace(/</g, " ")}`.trim();
  if (sur && given && l1 && mrzSur.replace(/</g, "") === joined(sur) && mrzRest.replace(/</g, "").startsWith(joined(given))) r.flags.push("nameAgrees");

  const printed = [...new Set(findDates(text, order).map((d) => d.iso))];
  const labelled = (re: RegExp) => { // label and value can be on the same line or in the row below
    const i = lines.findIndex((l) => re.test(l));
    if (i < 0) return undefined;
    const same = findDates(lines[i].slice(lines[i].search(re)), order)[0]?.iso;
    if (same) return same;
    const below = findDates(lines.slice(i + 1).find((l) => l) ?? "", order), labels = [...lines[i].matchAll(/date of (birth|issue|expiry)/gi)].map((m) => m[0].toLowerCase());
    return below[Math.max(0, labels.findIndex((x) => re.test(x)))]?.iso;
  };
  r.fields.dob = labelled(/date of birth/i) ?? dob;
  r.fields.expiryDate = labelled(/date of expiry/i) ?? (expiry && printed.includes(expiry) ? expiry : undefined) ?? expiry;
  const rest = printed.filter((d) => d !== dob && d !== expiry && d !== r.fields.dob && d !== r.fields.expiryDate);
  r.fields.issueDate = labelled(/date of issue/i) ?? (rest.length === 1 ? rest[0] : undefined);
  if (dob && expiry) r.flags.push("coded");
  if (expiry && expiry === r.fields.expiryDate && printed.includes(expiry)) r.flags.push("expiryAgrees");
  if (dob && dob === r.fields.dob) r.flags.push("dobAgrees");
}

function cover(text: string, r: Reading) {
  const CUR = "(EUR|Euros?|€|USD|US\\$|\\$|INR|Rs\\.?|₹|GBP|£|CHF)", NUM = "(\\d[\\d,. ]*\\d)";
  const amounts = text.split("\n").filter((l) => /medical|hospital|sum insured|repatriat|cover/i.test(l) && !/premium|deductible|excess/i.test(l)).flatMap((l) =>
    [...l.matchAll(new RegExp(`${CUR}\\s*${NUM}|${NUM}\\s*${CUR}`, "gi"))].map((m) => ({ cur: (m[1] ?? m[4]).toUpperCase(), n: money(m[2] ?? m[3]), main: /medical|hospital|sum insured/i.test(l) })));
  const usable = amounts.filter((a) => a.n), main = usable.filter((a) => a.main), pick = main.length ? main : usable;
  if (!pick.length) return;
  const euro = pick.filter((a) => /EUR|€/.test(a.cur)), from = euro.length ? euro : pick;
  const low = from.reduce((a, b) => (+a.n! <= +b.n! ? a : b));
  r.fields.cover = low.n;
  r.currency = euro.length ? "EUR" : low.cur.replace("US$", "USD").replace(/^\$$/, "USD").replace("₹", "INR").replace(/^RS\.?$/, "INR");
  if (new Set(from.map((a) => a.n)).size > 1) r.flags.push("severalAmounts");
}

const assessmentYears = (text: string) => [...new Set([...text.matchAll(/assessment year\s*[:\-]?\s*(20\d\d)\s*[-–/]\s*(?:20)?(\d\d)/gi)].filter((m) => (+m[1] + 1) % 100 === +m[2]).map((m) => m[1]))].sort();

export function extract(type: DocType, pages: string[], order: DateOrder): Reading {
  const text = pages.join("\n");
  const r: Reading = { fields: {}, ...checkType(type, pages), pagesSeen: [], pagesTotal: 0, pageCount: pages.length, flags: [], found: [] };
  const flag = (name: string, re: RegExp) => { if (re.test(text)) r.flags.push(name); };
  const totals = new Set<number>();
  for (const m of text.matchAll(/\bpage\s*(?:no\.?\s*)?[:#]?\s*(\d{1,3})\s*(?:of|\/)\s*(\d{1,3})/gi)) { r.pagesSeen.push(+m[1]); totals.add(+m[2]); }
  r.pagesSeen = [...new Set(r.pagesSeen)].sort((a, b) => a - b);
  r.pagesTotal = Math.max(0, ...totals);
  if (totals.size > 1) r.flags.push("severalPageTotals");
  if ((text.match(/[\u0900-\u0DFF]/g)?.length ?? 0) > (text.match(/[A-Za-z]/g)?.length ?? 0)) r.flags.push("otherLanguage");
  if (type === "passport") { passport(text, order, r); return r; }

  const names = labelledNames(type, text);
  if (names.length) r.fields.name = names.join(", ");
  if (type !== "flight" && names.some((n) => compareNames(n, names[0]) !== "match")) r.flags.push("severalNames");
  const dates = [...new Set(findDates(text, order).map((d) => d.iso))].sort();
  if (type === "bank") {
    const p = range(text, order, /(statement\s+)?period|statement (from|date|for)|\bfrom\b/);
    if (p) [r.fields.start, r.fields.end] = p;
    const b = [...text.matchAll(/closing balance[^\d\n]*(\d[\d,.]*\d)/gi)].pop();
    if (b) r.fields.balance = money(b[1]);
    flag("salary", /salary|\bsal\b/i);
    flag("pension", /pension/i);
  } else if (type === "insurance") {
    const p = policyDates(text, order);
    if (p.dates) [r.fields.start, r.fields.end] = p.dates;
    if (p.conflict) r.flags.push("datesConflict");
    cover(text, r);
    flag("schengen", /schengen/i);
    flag("worldwide", /world\s?-?wide/i);
    flag("excludes", /(exclud|except|not (valid|cover))[^.\n]{0,40}(schengen|europe|switzerland)|(schengen|europe|switzerland)[^.\n]{0,20}(excluded|not covered)/i);
    flag("repatriation", /repatriation/i);
    flag("urgentCare", /(urgent|emergency)[^.\n]{0,30}(medical|hospital|treatment)|(medical|hospital)[^.\n]{0,30}emergenc/i);
    r.insurer = approvedInsurers.find(([, re]) => re.test(text))?.[0];
  } else if (type === "hotel") {
    const ins = after(text, order, /check-?\s?in(?: date)?|arrival(?: date)?/), outs = after(text, order, /check-?\s?out(?: date)?|departure(?: date)?/);
    const stays = ins.slice(0, outs.length).map((d, i) => [d, outs[i]] as const).filter(([a, b]) => a < b).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    // A check-in without its own check-out, or one check-in with two check-outs, can't be paired safely.
    const once = (l: string[]) => [...new Set(l)];
    if (ins.length && outs.length && (once(ins).length !== once(outs).length || ins.length !== outs.length || stays.length !== ins.length)) r.flags.push("datesConflict");
    if (stays.length) {
      r.fields.start = stays[0][0];
      r.found = stays.map(([a, b]) => `${a}/${b}`);
      let end = stays[0][1];
      for (const [a, b] of stays) { if (a > end) r.flags.push("gap"); if (b > end) end = b; }
      r.fields.end = end;
    }
  } else if (type === "letter") {
    flag("noObjection", /no[- ]?objection/i);
    flag("position", /designation|position|work(s|ed|ing)?\b[^.\n]{0,40}\bas\b|employed as|(is|as) (an?|our|the) [a-z ]*(manager|engineer|analyst|director|officer|executive|consultant|partner|owner|proprietor)/i);
    flag("service", /\bsince\b|joined|\d+ (years?|months?)|date of joining|from .{4,20} (till|to) (date|present)/i);
    flag("purpose", /touris|holiday|vacation|leisure|sightseeing/i);
    r.found = dates;
    if (new Set(dateSpans(text, order).map((x) => x.span.join())).size > 1) r.flags.push("datesConflict");
    const span = dateSpan(text, order), other = dates.length === 2 && !/\b(since|joined|joining|dated?)\b/i.test(text) ? dates : null;
    if (span ?? other) [r.fields.start, r.fields.end] = (span ?? other)!;
  } else if (type === "flight") {
    r.found = dates;
    const days = flightDays(text, order);
    if (days.length) r.fields.start = days[0];
    if (days.length > 1) r.fields.end = days.at(-1);
  }
  else if (type === "payslip") {
    const m = findMonths(text);
    r.found = m.length ? m : [...new Set(dates.map((d) => d.slice(0, 7)))];
  } else if (type === "itr") {
    r.found = assessmentYears(text);
    // Only the ITR-V or Acknowledgement counts, for each year. The full return form has parts and schedules instead.
    const kinds = pages.map((p) => {
      const title = /return\s+(verification|acknowledge?ment)/i.test(p), full = !title && /\bITR\s?-?\s?[1-7]\b/i.test(p) && /\bpart\s+[A-D]\b|\bschedule\s+[A-Z]/i.test(p);
      return { full, accepted: title || (!full && /\bITR\s?-?\s?V\b|verification form/i.test(p)), years: assessmentYears(p) };
    });
    const proven = kinds.filter((k) => k.accepted).flatMap((k) => k.years);
    if (!kinds.some((k) => k.accepted) || r.found.some((y) => !proven.includes(y))) r.flags.push(kinds.some((k) => k.full) ? "itrFullForm" : "itrUnproven");
  }
  else if (type === "business") {
    flag("gst", /\bGST/i);
    flag("annexA", /annex(ure)?\s*-?\s*A\b/i);
    flag("annexB", /annex(ure)?\s*-?\s*B\b/i);
  }
  return r;
}

export type Readings = { dmy: Reading; mdy?: Reading };
/** Reads both ways when a date such as 03/04/2027 is unclear, so the traveller can say which one is right. */
export function readDetails(type: DocType, pages: string[], faintDates = false): Readings {
  const r = readBothWays(type, pages);
  if (faintDates) for (const x of [r.dmy, r.mdy]) x?.flags.push("datesFaint");
  return r;
}
/** For a photo that can't be read: every detail is blank. */
export const emptyReading = (): Reading => ({ fields: {}, typeCheck: "ok", pagesSeen: [], pagesTotal: 0, pageCount: 1, flags: ["unreadable"], found: [] });

function readBothWays(type: DocType, pages: string[]): Readings {
  const text = pages.join("\n"), proven = provenOrder(text);
  const dmy = extract(type, pages, "dmy");
  if (proven === "dmy") return { dmy };
  const mdy = extract(type, pages, "mdy");
  if (proven === "mdy") return { dmy: mdy };
  if (JSON.stringify(dmy) === JSON.stringify(mdy)) return { dmy };
  // On a passport the coded lines settle it.
  if (dmy.flags.includes("expiryAgrees") !== mdy.flags.includes("expiryAgrees")) return { dmy: dmy.flags.includes("expiryAgrees") ? dmy : mdy };
  return { dmy, mdy };
}
