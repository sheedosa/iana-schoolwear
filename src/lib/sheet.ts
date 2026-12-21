import { useEffect, useRef } from "react";

// A reload while a basket, menu or size guide was open keeps that sheet's history entry, with the sheet now shut:
// the first Back would then do nothing. Step out of the stale entry once, before the page starts.
try { if ((window.history.state as { sheet?: string } | null)?.sheet) window.history.back(); } catch { /* no history */ }

/** What a basket or a size guide needs while it is open: the page behind stays still, and the phone's Back
    gesture (or the browser's Back button) closes it instead of leaving the page. Escape and focus are the
    sheet's own business. `id` names the sheet in the history entry it adds. */
export function useSheet(open: boolean, close: () => void, id: string) {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    // Hold the page still. Where the scrollbar takes room (desktop), keep that room so nothing shifts sideways.
    const gap = window.innerWidth - root.clientWidth;
    root.classList.add("locked");
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;

    // One history entry for the open sheet. It copies the router's own state, so the router sees the same page.
    let pushed = false;
    const timer = window.setTimeout(() => {
      window.history.pushState({ ...(window.history.state ?? {}), sheet: id }, "");
      pushed = true;
    }, 0);
    const onPop = () => { pushed = false; closeRef.current(); };
    window.addEventListener("popstate", onPop);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
      root.classList.remove("locked");
      document.body.style.paddingRight = "";
      // Closed by its button, Escape or a tap outside: take the sheet's entry back out of the history.
      if (pushed && (window.history.state as { sheet?: string } | null)?.sheet === id) window.history.back();
    };
  }, [open, id]);
}

/** Keep Tab inside an open sheet, close it with Escape, and hand focus back to whatever opened it. `box` is the
    sheet's panel; the first control in it takes focus when it opens. */
export function useTrap(open: boolean, box: { current: HTMLElement | null }, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const path = window.location.pathname;
    const stops = () => [...(box.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select")) ?? []].filter((el) => el.offsetParent !== null || el === document.activeElement);
    stops()[0]?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeRef.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const list = stops();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !box.current.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !box.current.contains(at))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // A link in the sheet went to another page: that page's heading has focus now, so leave it there.
      if (window.location.pathname !== path) return;
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, [open, box]);
}

/** Hold the page still while a sheet that keeps its own history is open (the filter sheet). */
export function useLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.classList.add("locked");
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => { root.classList.remove("locked"); document.body.style.paddingRight = ""; };
  }, [open]);
}
