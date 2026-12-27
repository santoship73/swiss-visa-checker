import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { route, selfChecksFor } from "../shared/routes/switzerland-india-tourist";
import type { Application } from "./TripForm";

export function SelfChecks({ app }: { app: Application }) {
  const checks = selfChecksFor(app.workStatus), [error, setError] = useState("");
  const save = useMutation(api.applications.setSelfCheck).withOptimisticUpdate((store, { id, on }) => {
    const now = store.getQuery(api.applications.get, {});
    if (now) store.setQuery(api.applications.get, {}, { ...now, selfChecked: on ? [...now.selfChecked, id] : now.selfChecked.filter((x) => x !== id) });
  });
  return (
    <>
      <h1>Check this yourself</h1>
      <p>The <a href={route.source} target="_blank" rel="noreferrer">official checklist</a> also asks for these, but software can't confirm them.</p>
      <p className="muted" role="status">{checks.filter((c) => app.selfChecked.includes(c.id)).length} of {checks.length} ticked</p>
      {[...new Set(checks.map((c) => c.group))].map((g) => (
        <fieldset className="card ticks" key={g}><legend className="sr">{g}</legend><h2 aria-hidden>{g}</h2>{checks.filter((c) => c.group === g).map((c) => (
          <label key={c.id}><input type="checkbox" checked={app.selfChecked.includes(c.id)} onChange={(e) => { setError(""); save({ id: c.id, on: e.target.checked }).catch(() => setError("We couldn't save that. Please try again.")); }} />{c.text}</label>
        ))}</fieldset>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack"><a className="button primary" href="#/">Back to my checklist</a></div>
    </>
  );
}
