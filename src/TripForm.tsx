import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type FormEvent } from "react";
import { api } from "../convex/_generated/api";
import { todayInIndia } from "../shared/checker/dates";
import { isSupported, itemsFor, route, type WorkStatus } from "../shared/routes/switzerland-india-tourist";
import type { Trip } from "./guest";
import { Step } from "./Step";
import { message } from "./lib";

export type Application = NonNullable<FunctionReturnType<typeof api.applications.get>>;
const COUNTRIES = ["India"], PLACES = ["Switzerland"];
const SOON = "More countries coming soon";
const PURPOSES = ["Tourism", "Visiting family or friends", "Business", "Study", "Work", "Something else"];
const WORK: [WorkStatus, string][] = [["employed", "Employed"], ["self-employed", "Self-employed or company owner"], ["retired", "Retired"], ["student", "Student, aged 18 or over"], ["other", "Something else"]];

/** `save` keeps the trip in the browser for someone who hasn't signed in. `start` fills in answers that couldn't be saved to a new account. */
export function TripForm({ app, start, save: keep, done }: { app: Application | null; start?: Trip | null; save?: (t: Trip) => void; done: () => void }) {
  const saveTrip = useMutation(api.applications.saveTrip), save = async ({ trip }: { trip: Trip }) => (keep ? keep(trip) : void (await saveTrip({ trip }))), was = app ?? start;
  const [t, set] = useState({
    nationality: was?.nationality ?? "", residence: was?.residence ?? "", destination: was?.destination ?? "", purpose: was?.purpose ?? "",
    departDate: was?.departDate ?? "", returnDate: was?.returnDate ?? "", adult: was ? "yes" : "", workStatus: (was?.workStatus ?? "") as WorkStatus | "",
  });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const chosen = t.nationality && t.residence && t.destination && t.purpose, supported = isSupported(t), today = todayInIndia(Date.now());
  const select = (name: "nationality" | "residence" | "destination" | "purpose", label: string, options: string[], soon = "") => (
    <label>{label}<select required value={t[name]} onChange={(e) => set({ ...t, [name]: e.target.value })}><option value="" disabled>Choose</option>{options.map((o) => <option key={o}>{o}</option>)}{soon && <option value="soon" disabled>{soon}</option>}</select></label>
  );
  const removed = app && t.workStatus ? app.documents.filter((d) => !itemsFor(t.workStatus as WorkStatus).some((i) => i.id === d.itemId)) : [];
  const [blocked, setBlocked] = useState<"route" | "child" | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (!supported || t.adult === "no") { setBlocked(supported ? "child" : "route"); scrollTo(0, 0); return; }
    setBusy(true);
    try { await save({ trip: { ...t, adult: true, workStatus: t.workStatus as WorkStatus } }); done(); scrollTo(0, 0); }
    catch (x) { setError(message(x)); }
    setBusy(false);
  }
  if (blocked) return (
    <><Step n={1} /><section className="card roomy" role="alert">
      <h1>{blocked === "child" ? "We don't cover children's applications yet" : "We don't cover this trip yet"}</h1>
      {blocked === "child" ? <p>The <a href={route.source} target="_blank" rel="noreferrer">official checklist</a> has a section for children.</p> : <>
        <p>For now, we only check documents for Indian citizens living in India who are visiting Switzerland as tourists.</p><p>Please use the official website for your route.</p></>}
      <div className="stack"><button className="primary" onClick={() => setBlocked(null)}>Change my answers</button></div>
    </section></>
  );
  return (
    <form onSubmit={submit} className="form">
      <Step n={1} /><h1>{app ? "Change your trip" : "Where are you going?"}</h1>
      <p className="muted">Each application is for one traveller.</p>
      <div className="card form">
        {select("nationality", "Your nationality", COUNTRIES, SOON)}
        {select("residence", "Country you live in", COUNTRIES, SOON)}
        {select("destination", "Where are you going?", PLACES, SOON)}
        {select("purpose", "Purpose of trip", PURPOSES)}
        <p className="muted">For now, we cover Indian citizens living in India who are visiting Switzerland. More countries are coming soon. For any other trip, please use that country's official website.</p>
      </div>
      {chosen && supported && <div className="card form">
        <fieldset><legend>Is the traveller 18 or over?</legend><div className="choices">
          {[["yes", "Yes"], ["no", "No"]].map(([v, l]) => <label key={v}><input type="radio" name="adult" required checked={t.adult === v} onChange={() => set({ ...t, adult: v })} />{l}</label>)}</div></fieldset>
        {t.adult !== "no" && <>
          <label>Work status<select required value={t.workStatus} onChange={(e) => set({ ...t, workStatus: e.target.value as WorkStatus })}><option value="" disabled>Choose</option>{WORK.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="pair">
            <label>Departure date<input type="date" required min={today} value={t.departDate} onChange={(e) => set({ ...t, departDate: e.target.value })} /></label>
            <label>Return date<input type="date" required min={t.departDate || today} value={t.returnDate} onChange={(e) => set({ ...t, returnDate: e.target.value })} /></label>
          </div>
          <p className="muted">{route.processing.text} <a href={route.processing.source} target="_blank" rel="noreferrer">Official source</a></p></>}
      </div>}
      {app && supported && app.documents.length > 0 && <p className="callout">Saving checks all your documents again.{removed.length > 0 && <> <strong>{removed.length} document{removed.length > 1 ? "s" : ""} will be deleted</strong>, because your new checklist doesn't ask for {removed.length > 1 ? "them" : "it"}.</>}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack"><button className="primary" disabled={busy}>{busy ? "Saving…" : app ? "Save and check again" : "Show my checklist"}</button>{app && <button type="button" className="quiet" onClick={done}>Cancel</button>}</div>
    </form>
  );
}
