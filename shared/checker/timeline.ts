// Works out which days of the trip each paper covers. Pure code: same dates in, same days out.
import { addDays, isDate, showDate } from "./dates";

export type Span = { start?: string; end?: string };

/** Every day from the first to the last, both included. Empty if the dates are missing or the wrong way round. */
export function daysBetween(start?: string, end?: string): string[] {
  const out: string[] = [];
  if (isDate(start) && isDate(end)) for (let d = start; d <= end && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}
/** The days of the trip the paper doesn't cover, or null if its dates can't be read. */
export const missingDays = (trip: Span, paper: Span): string[] | null =>
  isDate(paper.start) && isDate(paper.end) ? daysBetween(trip.start, trip.end).filter((d) => d < paper.start! || d > paper.end!) : null;

/** Neighbouring days as one group, so 13 and 14 May are one problem and not two. */
export function runs(days: string[]): string[][] {
  const out: string[][] = [];
  for (const d of days) { const last = out.at(-1); if (last && addDays(last.at(-1)!, 1) === d) last.push(d); else out.push([d]); }
  return out;
}
export type Stay = [string, string];
/** Hotel stays. A corrected date replaces what was read, as one stay. */
export function staysOf(read: Span, now: Span, found: string[]): Stay[] {
  if (!isDate(now.start) || !isDate(now.end)) return [];
  if (found.length && now.start === read.start && now.end === read.end) return found.map((s) => s.split("/") as Stay);
  return [[now.start, now.end]];
}
/** The nights of the trip without a hotel, each named by the day it starts. */
export const nightsWithout = (trip: Span, stays: Stay[]): string[] =>
  isDate(trip.end) ? daysBetween(trip.start, addDays(trip.end, -1)).filter((d) => !stays.some(([a, b]) => a <= d && d < b)) : [];

const short = (d: string) => showDate(d).slice(0, -5);
export const sayAll = (days: string[]) => runs(days).map(sayDays).join(", ");
/** "13 May", "13 and 14 May" or "4 to 14 May". */
export function sayDays(days: string[]): string {
  const a = days[0], b = days.at(-1)!;
  if (a === b) return short(a);
  return `${a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) : short(a)} ${days.length === 2 ? "and" : "to"} ${short(b)}`;
}
