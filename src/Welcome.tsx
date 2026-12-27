import { useEffect, useState } from "react";
import { SIGN_IN_AGAIN } from "./lib";
import { GoogleButton } from "./SignIn";

export function Welcome({ ended }: { ended: boolean }) {
  const [left] = useState(() => sessionStorage.getItem("left"));
  useEffect(() => { const t = setTimeout(() => sessionStorage.removeItem("left"), 3000); return () => clearTimeout(t); }, []);
  return (
    <>
      <h1>Find out what needs fixing before you book your visa appointment</h1>
      {left === "deleted" ? <p className="callout" role="status">Your account and documents have been deleted.</p> : left === "out" ? <p className="callout" role="status">You're signed out.</p> : ended ? <p className="callout" role="alert">{SIGN_IN_AGAIN}</p> : null}
      <p className="lead">Tell us about your trip, upload your documents, and we'll check them against the official checklist.</p>
      <ol className="steps card">{["Your trip", "Your documents", "What to fix"].map((s, i) => <li key={s}><i aria-hidden>{i + 1}</i>{s}</li>)}</ol>
      <div className="stack"><a className="button primary" href="#/sample">Try a sample</a><GoogleButton look="second" /><a className="button quiet" href="#/trip">See my checklist without signing in</a></div>
      <p className="muted">You only need to sign in to upload. For Indian citizens living in India, visiting Switzerland as tourists.</p>
    </>
  );
}
