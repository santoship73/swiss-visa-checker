import { showDate } from "../shared/checker/dates";
import { itemsFor, route, selfChecksFor } from "../shared/routes/switzerland-india-tourist";
import { fixList } from "./Timeline";
import { Icon } from "./Icon";
import { Step } from "./Step";
import { nextStep, STATUS, statusOf } from "./status";
import type { Application } from "./TripForm";

export function Checklist({ app, guest = false }: { app: Application; guest?: boolean }) {
  const items = itemsFor(app.workStatus), checks = selfChecksFor(app.workStatus), ticked = checks.filter((c) => app.selfChecked.includes(c.id)).length;
  const good = items.filter((i) => statusOf(i, app) === "good").length, next = nextStep(app), ready = good === items.length, left = items.some((i) => statusOf(i, app) === "upload"), fixes = fixList(app), bad = fixes.filter((f) => f.level === "fix").length;
  return (
    <>
      <Step n={guest ? 2 : left ? 3 : 5} /><h1>Your checklist</h1>
      <p className="trip">Switzerland, tourism<br />{showDate(app.departDate)} to {showDate(app.returnDate)} <a href="#/trip">Change trip</a></p>
      <div className="progress" role="img" aria-label={`${good} of ${items.length} documents are good`}><span style={{ width: `${(good / items.length) * 100}%` }} /></div>
      <p><strong>{good} of {items.length}</strong> documents are good</p>
      {app.checklistChange && <p className="callout">The official checklist has changed, so we checked your documents again. {app.checklistChange}</p>}
      <section className="card next" aria-label="Next step">
        {ready ? <><h2>Your documents are ready</h2><p>Everything we could read meets the official checklist.{ticked < checks.length && " There are still a few things to check yourself."}</p><a className="button primary" href={ticked < checks.length ? "#/yourself" : "#/timeline"}>{ticked < checks.length ? "Check this yourself" : "See your trip timeline"}</a></>
          : !next ? <><h2>We've checked what we can</h2><p>Some documents are still “not sure”. Open them to see what to ask your visa centre.</p><a className="button primary" href="#/timeline">See what we're not sure about</a></>
          : app.documents.length === 0 ? <><h2>Let's start with your passport</h2><p>We compare the names on your other documents with it.</p><a className="button primary" href={`#/document/${next.item.id}`}>{next.button}</a></>
          : <><h2>{next.text}</h2><a className="button primary" href={`#/document/${next.item.id}`}>{next.button}</a></>}
      </section>
      {guest && <p className="muted">You'll only be asked to sign in when you upload. Until then, your trip stays in this browser tab.</p>}
      <h2 className="gap">Do your papers agree?</h2>
      <ul className="rows"><li><a href="#/timeline"><Icon name="calendar" /><span className="row-name">Your trip timeline<small>Compares the dates on your papers</small></span>{bad ? <span className="badge fix"><i aria-hidden>!</i>{bad} to fix</span> : fixes.length ? <span className="badge unsure"><i aria-hidden>?</i>{fixes.length} not sure</span> : <span className="badge">See all dates</span>}</a></li></ul>
      <h2 className="gap">Your documents</h2>
      <ul className="rows">{items.map((i) => { const s = statusOf(i, app), note = s === "fix" || s === "unsure" ? app.documents.find((d) => d.itemId === i.id)?.notes.find((n) => n.level === s) : undefined,
        why = app.notApplicable.includes(i.id) ? "You said this doesn't apply to you" : i.type === "unlisted" ? "Ask your visa centre what to bring" : note && (note.short ?? note.text); return (
        <li key={i.id}><a href={`#/document/${i.id}`}><Icon name={i.type} /><span className="row-name">{i.title}{why && <small>{why}</small>}</span><span className={`badge ${s}`}>{STATUS[s].mark && <i aria-hidden>{STATUS[s].mark}</i>}{STATUS[s].text}</span></a></li>); })}</ul>
      <h2 className="gap">Things only you can check</h2>
      <ul className="rows"><li><a href="#/yourself"><Icon name="tick" /><span className="row-name">Check this yourself<small>Photo, form, fee and more</small></span><span className="badge">{ticked} of {checks.length} ticked</span></a></li></ul>
      <p className="muted">Based on the <a href={route.source} target="_blank" rel="noreferrer">official Swiss visa checklist</a>. We checked it on {showDate(route.dateChecked)}.</p>
    </>
  );
}
