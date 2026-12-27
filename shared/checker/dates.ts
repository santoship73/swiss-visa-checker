// All dates are plain "YYYY-MM-DD" text, so time zones can't shift them.
export type DateOrder = "dmy" | "mdy";
export type FoundDate = { iso: string; index: number; raw: string };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function makeDate(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  return y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m) ? `${y}-${pad(m)}-${pad(d)}` : null;
}
export const isDate = (s: string | undefined | null): s is string =>
  !!s && /^\d{4}-\d\d-\d\d$/.test(s) && makeDate(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8)) === s;

/** Adds months; 30 November plus 3 months is the last day of February. */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = y * 12 + (m - 1) + n, yy = Math.floor(t / 12), mm = (t % 12) + 1;
  return `${yy}-${pad(mm)}-${pad(Math.min(d, daysIn(yy, mm)))}`;
}
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const showDate = (iso: string) => `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1].replace(/^./, (c) => c.toUpperCase())} ${iso.slice(0, 4)}`;
/** Today's date in India, where the travellers are. */
export const todayInIndia = (now: number) => new Date(now + 5.5 * 3600000).toISOString().slice(0, 10);

const NUMERIC = /(?<![\d/.-])(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d/])/g;

/** Tells whether the file itself proves how its number-only dates are written. */
export function provenOrder(text: string): DateOrder | null {
  let dmy = false, mdy = false;
  for (const [, a, , b] of text.matchAll(NUMERIC)) {
    if (+a > 12 && +a <= 31 && +b >= 1 && +b <= 12) dmy = true;
    if (+b > 12 && +b <= 31 && +a >= 1 && +a <= 12) mdy = true;
  }
  return dmy === mdy ? null : dmy ? "dmy" : "mdy";
}

export function findDates(text: string, order: DateOrder): FoundDate[] {
  const out: FoundDate[] = [];
  const add = (iso: string | null, m: RegExpMatchArray) => { if (iso) out.push({ iso, index: m.index!, raw: m[0] }); };
  for (const m of text.matchAll(NUMERIC)) {
    const a = +m[1], b = +m[3], y = +m[4];
    const first = order === "dmy" ? makeDate(y, b, a) : makeDate(y, a, b);
    add(first ?? (order === "dmy" ? makeDate(y, a, b) : makeDate(y, b, a)), m);
  }
  for (const m of text.matchAll(/(?<!\d)(\d{4})-(\d\d)-(\d\d)(?!\d)/g)) add(makeDate(+m[1], +m[2], +m[3]), m);
  for (const m of text.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[\\s/-]*${MON}[\\s/,.-]*(\\d{4}|\\d{2})(?![\\d:])`, "gi")))
    add(makeDate(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]), m);
  for (const m of text.matchAll(new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`, "gi")))
    add(makeDate(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]), m);
  return out.sort((x, y) => x.index - y.index);
}

/** Finds "October 2026" style months that are not part of a full date. Returns "YYYY-MM". */
export function findMonths(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(new RegExp(`(?<!\\d[\\s/-]{0,2})\\b${MON}[\\s',/-]*(\\d{4})(?!\\d)`, "gi")))
    out.add(`${m[2]}-${pad(MONTHS.indexOf(m[1].toLowerCase()) + 1)}`);
  return [...out].sort();
}
