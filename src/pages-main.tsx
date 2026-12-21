// Entry point for the static GitHub Pages build (vite.pages.config.ts).
// No router or server: the page reads shared links from its own address.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Handoff, type Shared } from "@/components/Handoff";
import "./styles.css";

function readShared(): Shared {
  const params = new URLSearchParams(window.location.search);
  const out: Shared = {};
  for (const key of ["title", "text", "url"] as const) {
    const value = params.get(key);
    if (value) out[key] = value;
  }
  return out;
}

function clearShared() {
  window.history.replaceState(null, "", window.location.pathname);
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Handoff shared={readShared()} onShareHandled={clearShared} />
    </StrictMode>,
  );
}
