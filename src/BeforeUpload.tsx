import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { go } from "./App";
import { Step } from "./Step";

export function BeforeUpload() {
  const accept = useMutation(api.users.acceptNotice), [error, setError] = useState("");
  return (<>
    <Step n={3} /><section className="card roomy">
      <h1>Before you upload</h1>
      <div className="callout"><strong>We're not an official visa service.</strong> A good result doesn't mean your visa will be approved. Only the embassy decides that.</div>
      <dl className="facts">
        <div><dt>What we keep</dt><dd>Your files, and the details we read from them.</dd></div>
        <div><dt>Why</dt><dd>To check them against the official checklist.</dd></div>
        <div><dt>How long</dt><dd>30 days, then they're deleted automatically. You can delete them sooner.</dd></div>
        <div><dt>What we can't do</dt><dd>We can't tell whether a document is genuine.</dd></div>
      </dl>
      <p><strong>Use made-up documents only</strong>, never your real passport or bank statement.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack"><button className="primary" onClick={() => accept({}).then(() => scrollTo(0, 0), () => setError("We couldn't save that. Please try again."))}>I understand</button><button className="quiet" onClick={() => go("")}>Not now</button></div>
    </section>
  </>);
}
