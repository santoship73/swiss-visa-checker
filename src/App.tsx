import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../convex/_generated/api";
import { itemsFor } from "../shared/routes/switzerland-india-tourist";
import { BeforeUpload } from "./BeforeUpload";
import { Checklist } from "./Checklist";
import { DocumentScreen } from "./DocumentScreen";
import { SelfChecks } from "./SelfChecks";
import { Timeline } from "./Timeline";
import { TripForm } from "./TripForm";
import { Account } from "./Account";
import { Sample } from "./Sample";
import { Welcome } from "./Welcome";

export const go = (to: string) => { location.hash = `/${to}`; };

function useScreen() {
  const now = () => location.hash.replace(/^#\/?/, "");
  const [screen, set] = useState(now);
  useEffect(() => { const f = () => set(now()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return screen;
}
function useOnline() {
  const [online, set] = useState(navigator.onLine);
  useEffect(() => { const f = () => set(navigator.onLine); addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; }, []);
  return online;
}

const Failed = () => (
  <section className="card center"><h1>We couldn't open your checklist</h1><p>Your documents are safe. Please try again.</p><button className="primary" onClick={() => location.reload()}>Try again</button></section>
);
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Failed /> : this.props.children; }
}
function Opening({ text = "Opening your checklist…" }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 15000); return () => clearTimeout(t); }, []);
  return slow ? <Failed /> : <div role="status"><p className="muted">{text}</p>{[1, 2, 3].map((n) => <div key={n} className="ghost" />)}</div>;
}

function Screens() {
  const app = useQuery(api.applications.get, {}), me = useQuery(api.users.me, {}), refresh = useMutation(api.applications.refresh);
  const [name, id, more] = useScreen().split("/");
  const main = useRef<HTMLElement>(null);
  useEffect(() => { void refresh({}).catch(() => {}); }, [refresh]);
  useEffect(() => { scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [name, id]);
  const item = app && name === "document" ? itemsFor(app.workStatus).find((i) => i.id === id) : undefined;
  let screen: ReactNode;
  if (app === undefined || !me) screen = <Opening />;
  else if (name === "account") screen = <Account me={me} documents={app?.documents.length ?? 0} />;
  else if (!app || name === "trip") screen = <TripForm app={app} done={() => go("")} />;
  else if (item && !me.readNotice && item.type !== "unlisted") screen = <BeforeUpload />;
  else if (item) screen = <DocumentScreen key={item.id + more} item={item} app={app} change={more === "change"} />;
  else if (name === "timeline") screen = <Timeline app={app} />;
  else if (name === "yourself") screen = <SelfChecks app={app} />;
  else screen = <Checklist app={app} />;
  return <main ref={main} tabIndex={-1}>{name && (app || name === "account") ? <a className="back" href="#/">‹ Back</a> : null}{screen}</main>;
}

export function App() {
  const online = useOnline(), sample = useScreen() === "sample", { isLoading, isAuthenticated } = useConvexAuth(), was = useRef(false);
  const ended = was.current && !isAuthenticated && !isLoading;
  useEffect(() => { if (isAuthenticated) was.current = true; }, [isAuthenticated]);
  return (
    <>
      <p className="test-banner">Test version. Use made-up documents only.</p>
      <header className="top"><a href="#/"><img src="/icon.svg" alt="" />Visa document checker</a>{isAuthenticated && <a className="account" href="#/account">Your account</a>}</header>
      {!online && <p className="offline" role="alert">You're offline. What you've done is saved. We'll carry on when you're back.</p>}
      {sample ? <Sample /> : isLoading ? <main><Opening text="Signing you in…" /></main> : isAuthenticated ? <Catch><Screens /></Catch> : <main><Welcome ended={ended} /></main>}
      <footer>This isn't an official visa service. Only the embassy decides who gets a visa.</footer>
    </>
  );
}
