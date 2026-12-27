import { useEffect, useRef, useState } from "react";
import { isDate, showDate } from "../shared/checker/dates";
import { daysBetween, missingDays, nightsWithout, staysOf } from "../shared/checker/timeline";
import { isDated } from "../shared/checker/rules";
import type { Fields, Note } from "../shared/checker/types";
import { itemsFor, route, type ChecklistItem } from "../shared/routes/switzerland-india-tourist";
import { Calendar, MAX_DAYS, type Row } from "./Calendar";
import { Step } from "./Step";
import { statusOf } from "./status";
import type { Application } from "./TripForm";

const short = (d: string) => showDate(d).slice(0, -5);
const days = (a: string, b: string) => (a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${short(b)}` : `${short(a)} to ${short(b)}`);
/** "We read: insurance ends 12 May". For insurance, the start is only mentioned when it's a problem. */
export function weRead(d: Application["documents"][number], app: Application): string {
  const read: Fields = (d.dateOrder === "mdy" && d.otherFields ? d.otherFields : d.fields) ?? {}, now = { ...read, ...d.corrections }, type = itemsFor(app.workStatus).find((i) => i.id === d.itemId)?.type ?? "";
  if (!isDated(type) || d.status !== "done" || !d.readable || !isDate(now.start) || !isDate(now.end)) return "";
  const what = type === "insurance" ? `insurance ${now.start > app.departDate ? `starts ${short(now.start)} and ` : ""}ends ${short(now.end)}`
    : type === "flight" ? `flights on ${days(now.start, now.end).replace(" to ", " and ")}` : type === "hotel" ? `hotel ${staysOf(read, now, d.stays).map(([x, y]) => days(x, y)).join(", then ")}` : `letter says ${days(now.start, now.end)}`;
  return `${d.corrections.start !== undefined || d.corrections.end !== undefined ? "You told us" : "We read"}: ${what}`;
}
const NAMES: Record<string, string> = { flight: "Flight", hotel: "Hotel", insurance: "Insurance", letter: "Leave letter" };
const lineUp = (app: Application) => itemsFor(app.workStatus).filter((i) => i.type in NAMES).sort((a, b) => Object.keys(NAMES).indexOf(a.type) - Object.keys(NAMES).indexOf(b.type));

function rowFor(item: ChecklistItem, app: Application): Row {
  const trip = { start: app.departDate, end: app.returnDate }, days = daysBetween(trip.start, trip.end), status = statusOf(item, app), d = app.documents.find((x) => x.itemId === item.id);
  const row: Row = { id: item.id, title: NAMES[item.type], status, covered: [], marks: [], level: item.type === "insurance" || item.type === "letter" ? "fix" : "unsure" };
  // Drawn as soon as it's read, but not if it's the wrong document.
  if (d?.status === "confirm" && !app.notApplicable.includes(item.id)) return { ...row, status: "unsure" }; // unclear dates are never drawn
  if (!d || d.status === "checking" || !d.readable || app.notApplicable.includes(item.id)) return row;
  const read: Fields = (d.dateOrder === "mdy" && d.otherFields ? d.otherFields : d.fields) ?? {}, now = { ...read, ...d.corrections };
  if (weRead(d, app)) { row.read = weRead(d, app); row.change = `#/document/${item.id}/change`; }
  let gone: string[] | null;
  if (item.type === "hotel") {
    const stays = staysOf(read, now, d.stays);
    if (!stays.length) return row;
    gone = nightsWithout(trip, stays);
    if (gone.at(-1) === days.at(-2) && days.length > 1) return { ...row, marks: gone, covered: days.slice(0, -1).filter((x) => !gone!.includes(x)) };
  } else gone = missingDays(trip, now);
  if (!gone) return row;
  return { ...row, covered: days.filter((x) => !gone!.includes(x)), marks: status === "good" || !d.notes.length ? [] : gone };
}

type Fix = Note & { item: ChecklistItem; early: boolean };
/** Every problem once, most serious first, then in checklist order. */
export function fixList(app: Application): Fix[] {
  const all = itemsFor(app.workStatus).flatMap((item) => {
    const d = app.notApplicable.includes(item.id) ? undefined : app.documents.find((x) => x.itemId === item.id);
    return (d?.notes ?? []).map((n) => ({ ...n, item, early: d!.status === "confirm" }));
  });
  const once = all.filter((n, i) => all.findIndex((x) => x.text === n.text) === i);
  return [...once.filter((n) => n.level === "fix"), ...once.filter((n) => n.level === "unsure")];
}

const say = (f: Fix) => (f.level === "unsure" ? "Not sure" : f.early ? "Looks wrong" : "Needs fixing");

export function Timeline({ app }: { app: Application }) {
  const [picked, setPicked] = useState<{ id: string } | null>(null), list = useRef<HTMLDivElement>(null);
  const items = lineUp(app), rows = items.map((i) => rowFor(i, app)), fixes = fixList(app), bad = fixes.filter((f) => f.level === "fix").length, early = fixes.filter((f) => f.level === "fix" && f.early).length;
  const toConfirm = app.documents.filter((d) => d.status === "confirm" && !app.notApplicable.includes(d.itemId)).length;
  const passport = itemsFor(app.workStatus).find((i) => i.id === "passport")!, needed = [passport, ...items], waiting = needed.filter((i) => ["upload", "checking", "confirm"].includes(statusOf(i, app))).length;
  const agree = needed.every((i) => statusOf(i, app) === "good"), long = daysBetween(app.departDate, app.returnDate).length > MAX_DAYS;
  useEffect(() => {
    if (!picked) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-item="${picked.id}"]`);
    el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [picked]);
  return (
    <>
      <Step n={5} /><h1>Your trip timeline</h1>
      <p className="lead">{showDate(app.departDate)} to {showDate(app.returnDate)}</p>
      {long ? <p className="callout">This trip is too long to draw as a calendar. Check your trip dates. <a href="#/trip">Change trip</a></p>
        : <Calendar trip={{ start: app.departDate, end: app.returnDate }} rows={rows} still={!!picked} pick={(id) => setPicked({ id })} />}
      <div role="status">
        {bad ? <p className="verdict bad"><b aria-hidden>!</b><span><strong>{early === bad ? `${bad} thing${bad > 1 ? "s look" : " looks"} wrong` : `${bad} thing${bad > 1 ? "s" : ""} to fix`}</strong>{early > 0 && <><br />Please confirm the details we read, in case we misread them.</>}{fixes.length > bad && <><br />And {fixes.length - bad} we're not sure about.</>}</span></p>
          : fixes.length ? <p className="verdict"><b aria-hidden>?</b><span><strong>{fixes.length} thing{fixes.length > 1 ? "s" : ""} we're not sure about</strong><br />Please check {fixes.length > 1 ? "them" : "it"} below.</span></p>
          : toConfirm ? <p className="verdict"><b aria-hidden>…</b><span><strong>Waiting for you to check the details</strong><br />{toConfirm} paper{toConfirm > 1 ? "s need" : " needs"} you to confirm what we read. <a href="#/">See your checklist</a></span></p>
          : agree ? <p className="verdict"><b aria-hidden>✓</b><span><strong>These papers agree with each other.</strong> This doesn't mean your visa will be approved. Only the embassy decides that.</span></p>
          : <p className="verdict"><b aria-hidden>…</b><span><strong>{app.documents.some((d) => d.status === "done") ? "No problems so far." : "Nothing to compare yet."}</strong><br />{waiting ? `${waiting} of these ${needed.length} papers ${waiting > 1 ? "are" : "is"} still to upload or confirm, including your passport if you haven't added it.` : "Some papers are marked as not applying to you."}</span></p>}
      </div>
      {fixes.length > 0 && <h2 className="gap">What to fix, most serious first</h2>}
      <div ref={list}>{fixes.map((f, i) => (
        <section className={`card fix-it ${f.level}`} key={f.item.id + f.text} data-item={f.item.id} tabIndex={-1} aria-label={`${say(f)}: ${f.item.title}`}>
          <p className="over-line"><span className={`badge ${f.level}`}><i aria-hidden>{f.level === "fix" ? "!" : "?"}</i>{say(f)}</span> {f.item.title}</p>
          <h3>{f.short ?? f.text}</h3>{f.short && f.level === "unsure" && f.early && <p>{f.text}</p>}
          {f.values && <dl>{f.values.map((v) => <div key={v.label}><dt>{v.label}</dt><dd>{v.value}</dd></div>)}</dl>}
          {f.early && f.level === "fix" && <p><strong>First:</strong> confirm the details we read, in case we misread them.</p>}
          <p><strong>{f.early && f.level === "fix" ? "If they're right:" : "What to do:"}</strong> {f.next.split(/(https:\/\/\S+)/).map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noreferrer">official list (opens in a new tab)</a> : p))}</p>
          {f.rule && <p className="muted">Official rule: “{f.rule}”. <a href={route.source} target="_blank" rel="noreferrer">Swiss embassy's checklist (opens in a new tab)</a>, checked on {showDate(route.dateChecked)}.</p>}
          <a className={`button ${i ? "quiet" : "primary"}`} href={`#/document/${f.item.id}`}>{f.early ? "Check the details" : `Open ${f.item.title.toLowerCase()}`}</a>
        </section>))}</div>
      {!fixes.length && <div className="stack"><a className="button primary" href="#/">Back to my checklist</a></div>}
    </>
  );
}
