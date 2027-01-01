import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { preload } from "./lib/preload";

// GitHub Pages SPA fallback: 404.html redirects to /?p=<path>; restore it before React mounts.
const params = new URLSearchParams(window.location.search);
const p = params.get("p");
if (p) window.history.replaceState(null, "", import.meta.env.BASE_URL.replace(/\/$/, "") + p);

// The prerendered page stays on screen until the schools and products are in hand. Where that page was written
// for this very address (scripts/prerender.mjs names the path on <html data-prerendered>), React takes it over as
// it stands: nothing is drawn twice, and the picture that was the largest thing on screen is not replaced. A
// filtered address, a page reached through the 404 fallback and the dev server have no such page and are drawn afresh.
const root = document.getElementById("root")!;
const here = window.location.pathname.replace(/\/$/, "") || "/";
const written = document.documentElement.getAttribute("data-prerendered");
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const takeOver = !p && !window.location.search && written !== null && base + (written === "/" ? "" : written) === (here === base ? base : here) && root.childElementCount > 0;

void preload().then(() => {
  const app = <StrictMode><App /></StrictMode>;
  if (takeOver) hydrateRoot(root, app);
  else { root.textContent = ""; createRoot(root).render(app); }
  document.documentElement.removeAttribute("data-rerouting");
});
