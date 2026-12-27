import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { Confirm } from "./Confirm";

/** Leaves nothing behind for the Back button on a shared computer. */
export const leave = (why: "out" | "deleted") => { sessionStorage.setItem("left", why); location.replace("/"); };

export function Account({ me, documents }: { me: { name?: string; email?: string }; documents: number }) {
  const { signOut } = useAuthActions(), deleteDocuments = useMutation(api.users.deleteDocuments), deleteAccount = useMutation(api.users.deleteAccount);
  const [asking, ask] = useState<"documents" | "account" | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function out() {
    setBusy(true); setError("");
    try { await signOut(); leave("out"); } catch { setError("We couldn't sign you out. Please try again."); setBusy(false); }
  }
  return (
    <>
      <h1>Your account</h1>
      <div className="card"><p><strong>{me.name}</strong><br />{me.email}</p><p className="muted">{documents ? "Your documents are deleted automatically 30 days after you upload them." : "You have no documents stored."}</p></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack"><button className="primary" disabled={busy} onClick={out}>{busy ? "Signing out…" : "Sign out"}</button></div>
      <div className="apart">
        {asking === "documents" ? <Confirm title="Delete all your documents?" text="The files, the text we read from them and their results will all be removed. This can't be undone." yes="Yes, delete my documents" no="Keep my documents" run={() => deleteDocuments({})} close={() => ask(null)} />
          : asking === "account" ? <Confirm title="Delete your account?" text="Your trip, documents, details and results will all be removed. This can't be undone." yes="Yes, delete my account" no="Keep my account" run={async () => { sessionStorage.setItem("left", "deleted"); try { await deleteAccount({}); } catch (e) { sessionStorage.removeItem("left"); throw e; } await signOut().catch(() => {}); leave("deleted"); }} close={() => ask(null)} />
          : <div className="stack">{documents > 0 && <button className="quiet" onClick={() => ask("documents")}>Delete my documents</button>}<button className="quiet" onClick={() => ask("account")}>Delete my account</button></div>}
      </div>
    </>
  );
}
