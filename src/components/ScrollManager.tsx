import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Where the reader was on each page they have been to in this tab. A new page starts at the top (or at its
// #anchor); Back and Forward return to the place they left. Kept for the tab's lifetime in sessionStorage.
const STORE = "iana-scroll";
const seen = new Map<string, number>();
try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem(STORE) ?? "{}") as Record<string, number>)) seen.set(k, v); } catch { /* nothing kept */ }
const keep = () => { try { sessionStorage.setItem(STORE, JSON.stringify(Object.fromEntries([...seen].slice(-60)))); } catch { /* ignore */ } };

/** Land on an #anchor. If its element is not on the page yet (the live shop is still answering), wait for it. */
function toAnchor(hash: string) {
  const land = () => { const el = document.getElementById(decodeURIComponent(hash.slice(1))); el?.scrollIntoView({ block: "start" }); return !!el; };
  if (land()) return;
  const main = document.getElementById("main");
  if (!main) return;
  const watch = new MutationObserver(() => { if (land()) stop(); });
  const timer = window.setTimeout(() => stop(), 4000);
  function stop() { watch.disconnect(); window.clearTimeout(timer); }
  watch.observe(main, { childList: true, subtree: true });
  return stop;
}

// Whether this is the very first page of the visit. Decided once: the router gives that entry the key "default"
// for as long as the tab lives, so the key cannot tell a first arrival from a later step Back to the same entry.
let arriving = true;
let lastPath: string | null = null;
// The history entry on screen. Set as a page is drawn, before it scrolls, so a position is never noted against
// the entry the reader has just left (the move to the top of a new page used to be able to overwrite it).
let onScreen = "";

/** A new page hands keyboard and screen reader focus to its heading, so the reader starts at the top of the new
    page and hears what it is (WCAG 2.4.3). The page does not scroll for it and a mouse user sees no ring. */
function focusHeading() {
  const h1 = document.querySelector<HTMLElement>("#main h1");
  if (!h1) return;
  h1.setAttribute("tabindex", "-1");
  h1.focus({ preventScroll: true });
}

export function ScrollManager() {
  const { key, pathname, hash, state } = useLocation();
  const type = useNavigationType();
  const id = `${key}:${pathname}`;

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, []);

  // Note the position as the reader scrolls: one read per frame, nothing else.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      const entry = onScreen;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (entry === onScreen) seen.set(entry, window.scrollY); });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  useLayoutEffect(() => {
    onScreen = id;
    const first = arriving; arriving = false;
    const moved = lastPath !== null && lastPath !== pathname; lastPath = pathname;
    if (type === "POP") {
      // The first page of a visit starts at the top unless it is a reload or a step back into the site. After that,
      // Back to it returns to where the reader was, like any other page.
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const fresh = first && nav?.type !== "reload" && nav?.type !== "back_forward";
      const y = fresh ? undefined : seen.get(id);
      if (y !== undefined) {
        // A long listing lays out only the lines near the screen and guesses the height of the rest, so the place
        // noted on the way out is wrong for a freshly drawn page. Lay every line out for this one scroll (measured
        // on a phone: Back landed 180 to 550px from where the reader left without this); the lines remember their height.
        const root = document.documentElement;
        root.classList.add("restoring");
        window.scrollTo(0, y);
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("restoring")));
        return;
      }
      if (!hash) { window.scrollTo(0, 0); return; }
      return toAnchor(hash);
    }
    // A filter, a sort or the filter sheet changes the address but not the page: stay where the reader is.
    if ((state as { keepScroll?: boolean } | null)?.keepScroll) return;
    if (moved) focusHeading();
    if (!hash) { window.scrollTo(0, 0); return; }
    return toAnchor(hash);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
