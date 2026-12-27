import type { CSSProperties } from "react";
import { daysBetween, runs, sayDays, type Span } from "../shared/checker/timeline";
import { addDays, showDate } from "../shared/checker/dates";
import { STATUS, type Status } from "./status";

export type Row = {
  id: string; title: string; status: Status;
  /** Days of the trip this paper covers. */
  covered: string[];
  /** Days with a problem: "fix" days are red, "unsure" days are outlined. */
  marks: string[]; level: "fix" | "unsure";
  /** What we read, in words, with a way to change it. */
  read?: string; change?: string;
};
export const MAX_DAYS = 90;
const month = (d: string) => showDate(d).split(" ").slice(1).join(" ");

/** The trip as one bar per paper. The sample and real papers use the same calendar. */
export function Calendar({ trip, rows, pick, still }: { trip: Span; rows: Row[]; pick: (id: string) => void; still?: boolean }) {
  const days = daysBetween(trip.start, trip.end), n = days.length, every = Math.ceil(n / 11);
  const place = (g: string[]): CSSProperties => ({ gridColumn: `${days.indexOf(g[0]) + 1} / ${days.indexOf(g.at(-1)!) + 2}` });
  const red = new Set(rows.filter((r) => r.level === "fix").flatMap((r) => r.marks)), first = month(days[0]), last = month(days[n - 1]);
  return (
    <section className={"card calendar" + (still ? " settled" : "")} style={{ "--days": n } as CSSProperties} aria-label={`Trip calendar, ${sayDays(days)}`}>
      <p className="month">{first === last ? first : `${first} to ${last}`}</p>
      <div className={"days" + (n > 16 ? " long" : "")} aria-hidden>{days.map((d, i) => <span key={d} className={red.has(d) ? "red" : ""}>{i % every === 0 || (red.has(d) && n <= 16) ? +d.slice(8) : ""}</span>)}</div>
      {rows.map((r, i) => (
        <div className="paper" key={r.id} style={{ "--row": i } as CSSProperties}>
          <div className="paper-top"><h2>{r.title}</h2>{r.status !== "good" && <span className={`state ${r.status}`}>{STATUS[r.status].mark && <i aria-hidden>{STATUS[r.status].mark}</i>}{STATUS[r.status].text}</span>}</div>
          <div className="track">
            {runs(r.covered).map((g) => <span key={g[0]} className={"bar" + (r.marks.includes(addDays(g[0], -1)) ? " after" : "")} style={place(g)}>{g.length / n >= 0.35 ? sayDays(g) : <span className="sr">{sayDays(g)}</span>}</span>)}
            {runs(r.marks).map((g) => <button key={g[0]} className={`gap-days ${r.level}`} style={{ ...place(g), justifySelf: n <= 16 ? "stretch" : g.at(-1) === days[n - 1] ? "end" : "start", width: "100%" }} onClick={() => pick(r.id)} aria-label={`${sayDays(g)}: no ${r.title.toLowerCase()}. ${STATUS[r.level].text}. See what to do`}><b aria-hidden>{STATUS[r.level].mark}</b></button>)}
          </div>
          {r.read && <p className="we-read">{r.read} {r.change && <a className="button quiet" href={r.change} aria-label={`Change the ${r.title.toLowerCase()} dates`}>Change</a>}</p>}
        </div>
      ))}
    </section>
  );
}
