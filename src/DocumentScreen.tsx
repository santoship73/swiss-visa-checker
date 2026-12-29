import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import { showDate, todayInIndia } from "../shared/checker/dates";
import { PERSON_DAILY_UPLOADS } from "../shared/limits";
import { FIELDS_FOR, labelFor, isDateField, type FieldKey, type Fields } from "../shared/checker/types";
import { route, type ChecklistItem } from "../shared/routes/switzerland-india-tourist";
import { go } from "./App";
import { Confirm } from "./Confirm";
import { message, upload } from "./lib";
import { checkYourself } from "../shared/checker/good";
import { isDated } from "../shared/checker/rules";
import { Step } from "./Step";
import { weRead } from "./Timeline";
import { WhyGood } from "./WhyGood";
import { nextStep, STATUS, statusOf } from "./status";
import type { Application } from "./TripForm";

type Doc = Application["documents"][number];
type Type = keyof typeof FIELDS_FOR;
const isMoney = (k: FieldKey) => k === "balance" || k === "cover";
const show = (k: FieldKey, v?: string) => (!v ? "Not found" : isDateField(k) ? showDate(v) : isMoney(k) ? Number(v).toLocaleString("en-IN") : v);
const readFields = (d: Doc): Fields => (d.dateOrder === "mdy" && d.otherFields ? d.otherFields : d.fields) ?? {};
const WithLinks = ({ text }: { text: string }) => <>{text.split(/(https:\/\/\S+)/).map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noreferrer">official list</a> : p))}</>;

const Rules = ({ item, open }: { item: ChecklistItem; open?: boolean }) => (
  <details open={open}><summary>What the checklist asks for</summary><ul>{item.rules.map((r) => <li key={r}>{r}</li>)}</ul><p className="muted"><a href={route.source} target="_blank" rel="noreferrer">See the official checklist</a></p></details>
);
const Mark = ({ s }: { s: "good" | "fix" | "unsure" }) => <p className={`mark ${s}`}><i aria-hidden>{STATUS[s].mark}</i>{STATUS[s].text}</p>;

export function DocumentScreen({ item, app, change = false }: { item: ChecklistItem; app: Application; change?: boolean }) {
  const doc = app.documents.find((d) => d.itemId === item.id), status = statusOf(item, app), skipped = app.notApplicable.includes(item.id);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [editing, setEditing] = useState(change), [asking, setAsking] = useState(false);
  const token = useAuthToken(), remove = useMutation(api.documents.remove);
  const input = useRef<HTMLInputElement>(null), setSkip = useMutation(api.applications.setNotApplicable);
  async function choose(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(""); setEditing(false);
    const problem = await upload(token, item.id, [...files]);
    if (problem) setError(problem);
    setBusy(false);
    if (input.current) input.current.value = "";
  }
  const skip = (on: boolean) => setSkip({ itemId: item.id, on }).then(() => setError(""), (e) => setError(message(e)));
  const pick = (label: string, look: "primary" | "quiet") => <button type="button" className={look} onClick={() => input.current?.click()}>{label}</button>;
  const problem = error && <p className="error" role="alert">{error}</p>;
  const file = <input ref={input} id={`f-${item.id}`} className="sr" tabIndex={-1} aria-hidden type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.docx,.txt,image/*" onChange={(e) => void choose(e.target.files)} />;
  const madeUp = <p className="callout made-up"><strong>Made-up documents only.</strong> Never upload your real passport, bank statement or other papers.</p>;
  const sure = <Confirm title="Delete this document?" text="The file, the text we read from it and its result will all be removed. This can't be undone." yes="Yes, delete it" no="Keep it" run={() => remove({ id: doc!._id })} close={() => setAsking(false)} />, del = <button type="button" className="quiet" onClick={() => setAsking(true)}>Delete this document</button>;
  const title = <h1>{item.title}</h1>;

  if (item.type === "unlisted") return <><Step n={4} />{title}<Mark s="unsure" /><p>The checklist doesn't say what you should bring, for example if someone else is paying. Ask your visa centre.</p><div className="card"><Rules item={item} open /></div><div className="stack"><a className="button primary" href="#/">Back to my checklist</a></div></>;
  if (skipped) return <><Step n={4} />{title}<Mark s="unsure" /><p>You said this doesn't apply to you. The official checklist asks for this, so check with your visa centre.</p><div className="card"><Rules item={item} open /></div>{problem}<div className="stack"><a className="button primary" href="#/">Back to my checklist</a><button className="quiet" onClick={() => skip(false)}>It does apply to me</button></div></>;
  if (busy || status === "checking") return (
    <><Step n={3} />{title}<section className="card center" role="status"><div className="spinner" aria-hidden />{busy ? <><h2>Uploading…</h2><p>Keep this page open.</p></> : <><h2>Reading your document</h2><p>This usually takes under 20 seconds. You can leave this page.</p></>}</section>{file}</>
  );
  if (!doc) return (
    <>
      <Step n={3} />{title}
      <div className="card"><Rules item={item} open /></div>
      {item.help && <p>{item.help}</p>}
      {file}{problem}{madeUp}
      <div className="stack">{pick("Choose a file", "primary")}<p className="muted center-text">PDF, photo, Word (.docx) or text. Up to 5 MB each and 10 MB in total, and {PERSON_DAILY_UPLOADS} uploads a day.</p>{item.id !== "passport" && <button className="quiet" onClick={() => skip(true)}>Doesn't apply to me</button>}</div>
    </>
  );
  if (doc.readable && (doc.status === "confirm" || editing)) return (
    <>
      <Step n={4} /><p className="muted over">{item.title}</p>
      <Details key={doc._id} doc={doc} type={item.type} done={() => { setEditing(false); scrollTo(0, 0); if (change) go("timeline"); }} other={<>{pick("Use a different file", "quiet")}{del}</>} />
      {asking && sure}{file}{problem}{madeUp}
    </>
  );
  const s = status as "good" | "fix" | "unsure", next = nextStep(app, item.id);
  return (
    <>
      <Step n={4} />{title}
      <div role="status"><Mark s={s} />
        <p className="lead">{s === "good" ? "This one's ready. Everything we could read meets the checklist." : s === "fix" ? "Let's fix this one." : "We couldn't confirm this one."}</p></div>
      {s === "good" && <div className="card"><WhyGood checked={doc.checked} yourself={checkYourself(item)} /></div>}
      {weRead(doc, app) && <p className="we-read">{weRead(doc, app)} <button className="quiet" onClick={() => { setEditing(true); scrollTo(0, 0); }}>Change</button></p>}
      {doc.notes.map((n) => <div className={`note ${n.level}`} key={n.text}><strong>{n.text}</strong><span><WithLinks text={n.next} /></span></div>)}
      <div className="card">
        <Rules item={item} />
        {doc.readable && <Read doc={doc} type={item.type} />}
        {doc.files.length > 0 && <p className="muted file">Your file: {doc.files.map((f) => f.name).join(", ")}</p>}
        {doc.deleteAt && <p className="muted">Deletes automatically on {showDate(todayInIndia(doc.deleteAt))}</p>}
      </div>
      {file}{problem}{!asking && madeUp}
      {asking ? sure : <div className="stack">
        {s === "good" ? <button className="primary" onClick={() => go(next ? `document/${next.item.id}` : "")}>{next ? "Next document" : "Back to my checklist"}</button> : pick("Upload a new version", "primary")}
        {doc.readable && <button className="quiet" onClick={() => { setEditing(true); scrollTo(0, 0); }}>Correct a detail</button>}
        {s === "good" && pick("Upload a new version", "quiet")}
        {del}
      </div>}
    </>
  );
}

function Read({ doc, type }: { doc: Doc; type: Type }) {
  const read = readFields(doc);
  return <details><summary>Details we read</summary><dl>{FIELDS_FOR[type].map((k) => <div key={k}><dt>{labelFor(type, k)}</dt><dd>{doc.corrections[k] !== undefined ? <>{show(k, doc.corrections[k])} <small>(you corrected this; we read “{show(k, read[k])}”)</small></> : show(k, read[k])}</dd></div>)}</dl></details>;
}

function Details({ doc, type, done, other }: { doc: Doc; type: Type; done: () => void; other: React.ReactNode }) {
  const confirm = useMutation(api.documents.confirm), keys = FIELDS_FOR[type];
  const [order, setOrder] = useState<"dmy" | "mdy" | undefined>(doc.dateOrder);
  const [values, setValues] = useState<Fields>({ ...readFields(doc), ...doc.corrections }), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const twoWays = !!doc.otherFields, differs = keys.find((k) => isDateField(k) && doc.fields?.[k] !== doc.otherFields?.[k]);
  const pick = (o: "dmy" | "mdy") => { setOrder(o); setValues({ ...(o === "mdy" ? doc.otherFields : doc.fields) }); };
  async function save() {
    setBusy(true); setError("");
    const fields: Fields = {};
    for (const k of keys) fields[k] = isMoney(k) ? (values[k] ?? "").replace(/[,\s]/g, "") : values[k] ?? "";
    try { await confirm({ id: doc._id, fields, dateOrder: order }); done(); }
    catch (e) { const m = message(e); setError(m.startsWith("Something") ? "We couldn't save that. Please try again." : m); }
    setBusy(false);
  }
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h1>Is this what your document says?</h1>
      <p className="muted file">{doc.files.map((f) => f.name).join(", ")}</p>
      {isDated(type) && doc.status === "confirm" && !twoWays && doc.notes.map((n) => <div className="note unsure" key={n.text} role="status"><strong>Not sure. {n.text}</strong><span>{n.next}</span></div>)}
      <div className="card form">
        {twoWays && <fieldset><legend>{differs ? `“${labelFor(type, differs)}” can be read two ways. Which is right?` : "Dates in this document can be read two ways. How are they written?"}</legend><div className="choices">
          {(["dmy", "mdy"] as const).map((o) => <label key={o}><input type="radio" name={`o-${doc._id}`} required checked={order === o} onChange={() => pick(o)} />{differs ? show(differs, (o === "dmy" ? doc.fields : doc.otherFields)?.[differs]) : o === "dmy" ? "Day first" : "Month first"}</label>)}</div></fieldset>}
        {(!twoWays || order) && keys.map((k) => <label key={k}>{labelFor(type, k)}<input type={isDateField(k) ? "date" : "text"} inputMode={isMoney(k) ? "decimal" : undefined} autoComplete="off" value={values[k] ?? ""} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />{!values[k] && <small className="muted">We couldn't find this.</small>}</label>)}
      </div>
      <p className="muted">Correct anything we misread. A corrected detail can make a result “not sure”, because we can't confirm it.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack"><button className="primary" disabled={busy || (twoWays && !order)}>{busy ? "Checking…" : "These details are right"}</button>{other}</div>
    </form>
  );
}
