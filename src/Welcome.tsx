import { useEffect, useState } from "react";
import { showDate } from "../shared/checker/dates";
import { daysBetween, missingDays, sayAll } from "../shared/checker/timeline";
import { route } from "../shared/routes/switzerland-india-tourist";
import { checkSample, SAMPLE_TRIP, samplePapers } from "../shared/sample";
import { Icon } from "./Icon";
import { SIGN_IN_AGAIN } from "./lib";
import { GoogleButton } from "./SignIn";
import { STATUS } from "./status";
import { STEPS } from "./Step";

const SAY = ["Your travel dates and work status.", "The papers the Swiss embassy asks for, for someone in your situation.", "A PDF or a phone photo. This is the only step that needs you to sign in.", "Good, needs fixing or not sure, always with the reason.", "Every problem in one list, the most serious first, with what to do."];
const ASKED: [string, string][] = [
  ["Will this get me a visa?", "No, and nobody can promise you one. “Good” means that what we could read matches the official checklist. Only the embassy decides who gets a visa."],
  ["Are you part of the embassy or VFS?", "No. We're independent. We'll never ask for your VFS or government login."],
  ["What if you can't read my document?", "We say “not sure” and tell you why. We never guess a date, a name or an amount."],
  ["Who can see what I upload?", "Other people using the app can't open your documents. The person who runs the app can reach the server to fix problems. Documents are deleted after 30 days, or sooner if you choose."],
  ["Does it cost anything?", "No, this test version is free. We never ask for payment details."],
];

/** The made-up sample in small, worked out by the same checker as real papers. */
function Example() {
  const trip = { start: SAMPLE_TRIP.departDate, end: SAMPLE_TRIP.returnDate }, days = daysBetween(trip.start, trip.end), results = checkSample(samplePapers);
  return (
    <figure className="example">
      <figcaption><strong>Example</strong> {showDate(trip.start).slice(0, -5)} to {showDate(trip.end)}</figcaption>
      <ul>{samplePapers.filter((p) => ["flight", "hotel", "insurance"].includes(p.id)).map((p) => {
        const r = results.get(p.id)!.result, gone = missingDays(trip, p) ?? [];
        return <li key={p.id}><span>{p.title}</span><span className={`badge ${r}`}><i aria-hidden>{STATUS[r].mark}</i>{STATUS[r].text}</span><span className="line" aria-hidden><i style={{ width: `${((days.length - gone.length) / days.length) * 100}%` }} /></span>{gone.length > 0 && <small>Doesn't cover {sayAll(gone)}</small>}</li>; })}</ul>
    </figure>
  );
}

export function Welcome({ ended }: { ended: boolean }) {
  const [left] = useState(() => sessionStorage.getItem("left"));
  useEffect(() => { const t = setTimeout(() => sessionStorage.removeItem("left"), 3000); return () => clearTimeout(t); }, []);
  return (
    <div className="welcome">
      <div className="hero">
        <div>
          <p className="route">Swiss tourist visa, for Indians living in India</p>
          <h1>Find out what needs fixing before you book your visa appointment</h1>
          {left === "deleted" ? <p className="callout" role="status">Your account and documents have been deleted.</p> : left === "out" ? <p className="callout" role="status">You're signed out.</p> : ended ? <p className="callout" role="alert">{SIGN_IN_AGAIN}</p> : null}
          <p className="lead">Tell us about your trip, upload your documents, and we'll check them against the official checklist.</p>
          <div className="stack"><a className="button primary" href="#/sample">Try a sample</a><a className="button second" href="#/trip">See my checklist without signing in</a></div>
          <ul className="facts-row"><li>Free</li><li>Every result has a reason</li><li>Documents deleted after 30 days</li></ul>
        </div>
        <Example />
      </div>
      <section className="card back-in"><h2>Been here before?</h2><p className="muted">Sign in to see your documents. New here? You only need to sign in to upload.</p><GoogleButton look="second" /></section>
      <h2 className="gap">How it works</h2>
      <ol className="steps card">{STEPS.map((s, i) => <li key={s}><i aria-hidden>{i + 1}</i><span><b>{s}</b><small>{SAY[i]}</small></span></li>)}</ol>
      <h2 className="gap">Common questions</h2>
      <div className="card asked">{ASKED.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      <p className="muted">Based on the <a href={route.source} target="_blank" rel="noreferrer">Swiss embassy's checklist (opens in a new tab)</a>. We checked it on {showDate(route.dateChecked)}.</p>
    </div>
  );
}
