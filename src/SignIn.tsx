import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { route, selfChecksFor, type ChecklistItem } from "../shared/routes/switzerland-india-tourist";
import { Step } from "./Step";
import type { Application } from "./TripForm";

const GoogleMark = () => <svg className="google" viewBox="0 0 48 48" aria-hidden focusable="false"><path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" /><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" /><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z" /><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" /></svg>;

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
  return <>{(failed || flowError) && !busy && <p className="error" role="alert">Google sign-in didn't finish. Nothing was saved. Please try again.</p>}<button className={look} disabled={busy} onClick={start}>{busy ? "Opening Google…" : <><GoogleMark />Continue with Google</>}</button></>;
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
