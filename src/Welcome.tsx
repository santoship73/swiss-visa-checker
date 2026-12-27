import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { SIGN_IN_AGAIN } from "./lib";

export function Welcome({ ended }: { ended: boolean }) {
  const { signIn } = useSignInWithGoogle(api.auth), { flowError } = useOauth();
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [left] = useState(() => sessionStorage.getItem("left"));
  useEffect(() => { const t = setTimeout(() => sessionStorage.removeItem("left"), 3000); return () => clearTimeout(t); }, []);
  // Coming back with the Back button from Google's page restores this page, so the button must work again.
  useEffect(() => { const f = () => setBusy(false); addEventListener("pageshow", f); return () => removeEventListener("pageshow", f); }, []);
  async function start() {
    setBusy(true); setFailed(false);
    const r = await signIn().catch(() => null);
    if (r?.status !== "redirect") { setFailed(true); setBusy(false); }
  }
  return (
    <>
      <h1>Find out what needs fixing before you book your visa appointment</h1>
      {left === "deleted" ? <p className="callout" role="status">Your account and documents have been deleted.</p> : left === "out" ? <p className="callout" role="status">You're signed out.</p> : ended ? <p className="callout" role="alert">{SIGN_IN_AGAIN}</p> : null}
      <p className="lead">Tell us about your trip, upload your documents, and we'll check them against the official checklist.</p>
      <ol className="steps card">{["Your trip", "Your documents", "What to fix"].map((s, i) => <li key={s}><i aria-hidden>{i + 1}</i>{s}</li>)}</ol>
      {(failed || flowError) && !busy && <p className="error" role="alert">Google sign-in didn't finish. Nothing was saved. Please try again.</p>}
      <div className="stack"><button className="primary" disabled={busy} onClick={start}>{busy ? "Opening Google…" : "Continue with Google"}</button><a className="button quiet" href="#/sample">Try a sample</a></div>
      <p className="muted">For Indian citizens living in India, visiting Switzerland as tourists.</p>
    </>
  );
}
