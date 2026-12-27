import { useEffect, useRef, useState } from "react";
import { showDate } from "../shared/checker/dates";
import { daysBetween, missingDays, sayAll } from "../shared/checker/timeline";
import { items, route, SOURCE } from "../shared/routes/switzerland-india-tourist";
import { checkSample, sampleReasons, SAMPLE_TRIP, samplePapers } from "../shared/sample";
import { Calendar } from "./Calendar";
import { WhyGood } from "./WhyGood";
import { STATUS } from "./status";

const trip = { start: SAMPLE_TRIP.departDate, end: SAMPLE_TRIP.returnDate };
const days = daysBetween(trip.start, trip.end);
const RULE = items.find((i) => i.id === "insurance")!.rules.find((r) => r.includes("entire stay"))!;

/** Made-up papers on one calendar. Everything here stays in the browser: nothing is uploaded or saved. */
export function Sample({ only = false }: { only?: boolean }) {
  const [end, setEnd] = useState(samplePapers.find((p) => p.id === "insurance")!.end), [open, setOpen] = useState(false);
  const fix = useRef<HTMLElement>(null), main = useRef<HTMLElement>(null);
  useEffect(() => { scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (open) { fix.current?.focus({ preventScroll: true }); fix.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, [open]);
  const papers = samplePapers.map((p) => (p.id === "insurance" ? { ...p, end } : p)), results = checkSample(papers);
  const missing = missingDays(trip, papers.find((p) => p.id === "insurance")!), red = new Set(missing ?? []);
  const result = results.get("insurance")!.result, allGood = [...results.values()].every((v) => v.result === "good");
  const which = missing?.length ? sayAll(missing) : "";
  return (
    <main className="sample" ref={main} tabIndex={-1}>
      {!only && <a className="back" href="#/">‹ Back</a>}
      <h1>Do these papers agree?</h1>
      <p className="lead">Ananya is a made-up traveller, going to Switzerland from 4 to 14 May 2027.</p>
      <p className="muted">Nothing here is uploaded or saved.</p>

      <Calendar trip={trip} still={open} pick={() => setOpen(true)} rows={papers.filter((p) => p.id !== "passport").map((p) => {
        const gone = missingDays(trip, p);
        return { id: p.id, title: p.title, status: results.get(p.id)!.result, level: "fix", covered: gone ? days.filter((d) => !gone.includes(d)) : [], marks: gone ?? [] };
      })} />

      <div role="status">
        {allGood ? <p className="verdict"><b aria-hidden>✓</b><span><strong>These papers agree with each other.</strong> This doesn't mean a visa will be approved. Only the embassy decides that.</span></p>
          : result === "unsure" ? <p className="verdict"><b aria-hidden>?</b><span><strong>Not sure.</strong> We can't read when the insurance ends.</span></p>
          : <p className="verdict bad"><b aria-hidden>!</b><span><strong>Needs fixing: {which}</strong><br />The insurance doesn't cover {missing!.length === 1 ? "this day" : "these days"}.</span></p>}
      </div>
      {!open && <div className="stack"><button className="primary" onClick={() => setOpen(true)}>See how to fix it</button></div>}

      {open && (
        <section className="card fix-it" ref={fix} tabIndex={-1} aria-labelledby="fix-title">
          <h2 id="fix-title">Insurance and trip dates</h2>
          <dl>
            <div><dt>Trip</dt><dd>{showDate(trip.start)} to {showDate(trip.end)}</dd></div>
            <div><dt>Insurance</dt><dd className={red.size ? "red" : ""}>{end ? `4 May 2027 to ${showDate(end)}` : "End date missing"}</dd></div>
          </dl>
          {allGood ? <p className="fixed" role="status"><strong>Fixed ✓. Your papers now agree.</strong></p>
            : <><h3>What to do</h3><p>Ask the insurer to change the dates, then upload the new policy.</p></>}
          <h3>The official rule</h3>
          <p>“{RULE}”<br /><a href={SOURCE} target="_blank" rel="noreferrer">Swiss embassy's checklist for India (opens in a new tab)</a><br /><span className="muted">We checked it on {showDate(route.dateChecked)}</span></p>
          <h3>{allGood ? "Change it again" : "Try the fix"}</h3>
          <label>New insurance end date<input type="date" value={end} min={trip.start} max="2027-12-31" onChange={(e) => setEnd(e.target.value)} /></label>
        </section>
      )}

      <h2 className="gap">All 5 papers</h2>
      <ul className="rows">{papers.map((p) => { const r = results.get(p.id)!.result; return <li key={p.id}><span className="row-name">{p.title}{p.id === "passport" && <small>Valid until {showDate(p.end)}</small>}</span><span className={"badge " + r}><i aria-hidden>{STATUS[r].mark}</i>{STATUS[r].text}</span>{r === "good" && <details><summary>Why {p.title.toLowerCase()} is good</summary><WhyGood {...sampleReasons(p)} /></details>}</li>; })}</ul>
      {!only && <div className="stack"><a className={`button ${open ? "primary" : "quiet"}`} href="#/">Check your own papers</a></div>}
    </main>
  );
}
