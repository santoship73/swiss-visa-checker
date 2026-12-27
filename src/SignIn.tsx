import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { route, selfChecksFor, type ChecklistItem } from "../shared/routes/switzerland-india-tourist";
import { Step } from "./Step";
import type { Application } from "./TripForm";

/** Google brings people back to the page they left, so the same button works on every screen. */
export function GoogleButton({ look = "primary" }: { look?: "primary" | "second" }) {
  const { signIn } = useSignInWithGoogle(api.auth), { flowError } = useOauth();
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  // Coming back with the Back button from Google's page restores this page, so the button must work again.
  useEffect(() => { const f = () => setBusy(false); addEventListener("pageshow", f); return () => removeEventListener("pageshow", f); }, []);
  async function start() {
    setBusy(true); setFailed(false);
    const r = await signIn().catch(() => null);
    if (r?.status !== "redirect") { setFailed(true); setBusy(false); }
  }
  return <>{(failed || flowError) && !busy && <p className="error" role="alert">Google sign-in didn't finish. Nothing was saved. Please try again.</p>}<button className={look} disabled={busy} onClick={start}>{busy ? "Opening Google…" : "Continue with Google"}</button></>;
}

export const SignInToUpload = ({ item }: { item: ChecklistItem }) => (
  <>
    {item.type !== "unlisted" && <Step n={2} />}<h1>{item.title}</h1>
    <div className="card"><details open><summary>What the checklist asks for</summary><ul>{item.rules.map((r) => <li key={r}>{r}</li>)}</ul><p className="muted"><a href={route.source} target="_blank" rel="noreferrer">See the official checklist</a></p></details></div>
    {item.type === "unlisted" ? <><p>The checklist doesn't say what you should bring, for example if someone else is paying. Ask your visa centre.</p><div className="stack"><a className="button primary" href="#/">Back to my checklist</a></div></> : <>
      <h2 className="gap">Sign in to upload</h2>
      <p>This keeps your documents private, so only you can open them. You'll come straight back to this page.</p>
      <p className="muted">We ask Google only for your name, email address and profile.</p>
      <p className="callout made-up"><strong>Made-up documents only.</strong> Never upload your real passport, bank statement or other papers.</p>
      <div className="stack"><GoogleButton /></div></>}
  </>
);

export function GuestSelfChecks({ app }: { app: Application }) {
  const checks = selfChecksFor(app.workStatus);
  return (
    <>
      <h1>Check this yourself</h1>
      <p>The <a href={route.source} target="_blank" rel="noreferrer">official checklist</a> also asks for these, but software can't confirm them. Sign in to tick them off.</p>
      {[...new Set(checks.map((c) => c.group))].map((g) => <section className="card" key={g}><h2>{g}</h2><ul>{checks.filter((c) => c.group === g).map((c) => <li key={c.id}>{c.text}</li>)}</ul></section>)}
      <div className="stack"><a className="button primary" href="#/">Back to my checklist</a></div>
    </>
  );
}
