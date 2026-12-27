import { useState } from "react";
/** Asks before anything is deleted. It only says "deleted" once the server has done it. */
export function Confirm({ title, text, yes, no, run, close }: { title: string; text: string; yes: string; no: string; run: () => Promise<unknown>; close: () => void }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  async function go() { setBusy(true); setFailed(false); try { await run(); close(); } catch { setFailed(true); } setBusy(false); }
  return (
    <section className="card" role="alertdialog" aria-label={title}>
      <h2>{title}</h2><p>{text}</p>
      {failed && <p className="error" role="alert">We couldn't delete everything. Please try again.</p>}
      <div className="stack"><button className="danger" disabled={busy} onClick={go}>{busy ? "Deleting…" : yes}</button><button className="quiet" disabled={busy} autoFocus onClick={close}>{no}</button></div>
    </section>
  );
}
