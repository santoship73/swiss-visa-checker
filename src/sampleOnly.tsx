import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Sample } from "./Sample";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <p className="test-banner">This is a made-up sample. You can't upload documents here.</p>
    <header className="top"><span className="brand"><img src="/icon.svg" alt="" />Visa document checker</span></header>
    <Sample only />
    <footer>This isn't an official visa service. Only the embassy decides who gets a visa.<nav><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></nav></footer>
  </StrictMode>,
);
