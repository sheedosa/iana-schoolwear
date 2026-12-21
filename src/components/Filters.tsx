import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SIZE_GROUPS, SORTS, written, type Facet, type Filters, type Sort } from "../lib/filters";
import { useLock, useTrap } from "../lib/sheet";

const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;
const SIZE_WAITS = "To filter by size, choose one item type first.";

/** After a control has removed itself (a tag, "Clear all"), put focus on what took its place: the tag now at the
    same position, else the last tag, else the filter button. Focus never falls back to the top of the page. */
function refocus(root: HTMLElement | null, index: number) {
  const pressed = document.activeElement as HTMLElement | null;
  let tries = 0;
  // The list redraws a moment after the press (the address changes first): wait until the pressed control has gone.
  const step = () => {
    if (pressed?.isConnected && pressed !== document.body && ++tries < 90) { requestAnimationFrame(step); return; }
    const at = document.activeElement;
    if (!root?.isConnected || (at && at !== document.body && at.isConnected)) return;
    const tags = root.querySelectorAll<HTMLElement>(".tag");
    const next = tags[Math.min(index, tags.length - 1)] ?? [...root.querySelectorAll<HTMLElement>(".tool-btn")].find((el) => el.offsetParent !== null);
    next?.focus({ preventScroll: true });
  };
  requestAnimationFrame(step);
}

/** A tick or a pressed key shows at once and the list follows: the choice lives in the address, which the router
    changes a moment later, and without this the box would read unticked until then (measured: about 190ms on a slow phone). */
function useEcho(value: boolean): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(value);
  useEffect(() => { setOn(value); }, [value]);
  return [on, setOn];
}
function SizeKey({ on, label, name, onToggle }: { on: boolean; label: string; name: string; onToggle: () => void }) {
  const [shown, setShown] = useEcho(on);
  return <button type="button" className="key" aria-pressed={shown} onClick={() => { setShown(!shown); onToggle(); }} aria-label={name}>{label}</button>;
}
function Tick({ id, on, onToggle }: { id: string; on: boolean; onToggle: () => void }) {
  const [shown, setShown] = useEcho(on);
  return <input id={id} type="checkbox" checked={shown} onChange={() => { setShown(!shown); onToggle(); }} />;
}

/** A filter's values: sizes as keys you can press several of, everything else as ticked lines with a count. */
function Options({ facet, f, idPrefix }: { facet: Facet; f: Filters; idPrefix: string }) {
  if (facet.key === "size") {
    const groups = SIZE_GROUPS.map((g) => ({ g, opts: facet.options.filter((o) => o.group === g) })).filter((x) => x.opts.length);
    return (
      <div className="space-y-3">
        {groups.map(({ g, opts }) => (
          <div key={g} role="group" aria-label={g}>
            {groups.length > 1 && <p className="t-small mb-1.5 font-medium text-mute">{g}</p>}
            <div className="keys keys-sm">
              {opts.map((o) => (
                <SizeKey key={o.id} on={facet.chosen.includes(o.id)} label={o.label} name={`${o.label}, ${items(o.n)}`} onToggle={() => f.toggle("size", o.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <ul className="checks">
      {facet.options.map((o) => {
        const id = `${idPrefix}-${facet.key}-${o.id}`;
        return (
          <li key={o.id}>
            <label htmlFor={id} className="check">
              <Tick id={id} on={facet.chosen.includes(o.id)} onToggle={() => f.toggle(facet.key, o.id)} />
              <span className="min-w-0 flex-1">{o.label}</span>
              <span className="num text-mute">{o.n}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function SortSelect({ f, id }: { f: Filters; id: string }) {
  return (
    <div className="sort">
      <label htmlFor={id} className="shrink-0 max-[359px]:sr-only">Sort by</label>
      <select id={id} value={f.sort} onChange={(e) => f.setSort(e.target.value as Sort)}>
        {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </div>
  );
}

/** Desktop: one button per filter in a line above the list; each opens its values underneath. */
function FilterBar({ f }: { f: Filters }) {
  const [open, setOpen] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      document.getElementById(`fbtn-${open}`)?.focus();
    };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={bar} className="hidden flex-wrap items-center gap-2 lg:flex" role="group" aria-label="Filter the list">
      {f.facets.map((facet) => {
        const isOpen = open === facet.key;
        return (
          <div key={facet.key} className="relative">
            <button
              id={`fbtn-${facet.key}`}
              type="button"
              className="tool-btn"
              aria-expanded={isOpen}
              aria-controls={`fpop-${facet.key}`}
              data-on={facet.chosen.length > 0}
              onClick={() => setOpen(isOpen ? null : facet.key)}
            >
              {facet.name}{facet.chosen.length > 0 && <span className="num">({facet.chosen.length})</span>}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={`transition-transform ${isOpen ? "rotate-180" : ""}`}><path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
            </button>
            {isOpen && (
              <div id={`fpop-${facet.key}`} className={`pop panel-in ${facet.key === "size" ? "pop-wide" : ""}`} role="group" aria-label={facet.name}>
                <Options facet={facet} f={f} idPrefix="bar" />
                {facet.chosen.length > 0 && <button type="button" className="link tap mt-1" onClick={() => { f.set(facet.key, []); document.getElementById(`fbtn-${facet.key}`)?.focus(); }}>Clear {facet.name.toLowerCase()}</button>}
              </div>
            )}
          </div>
        );
      })}
      {f.sizeWaits && <p className="t-small text-mute">{SIZE_WAITS}</p>}
    </div>
  );
}

/** Phones: a full-height sheet. It has its own history entry, so Back closes it and keeps what was chosen; the list
    behind follows every tick, and the button says how many items that leaves. */
function FilterSheet({ f, close }: { f: Filters; close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLock(true);
  useTrap(true, box, close);
  // A long size list starts folded so the other filters stay in view; everything else starts open.
  const [shut, setShut] = useState<Record<string, boolean>>(() => Object.fromEntries(f.facets.map((x) => [x.key, x.options.length > 24 && !x.chosen.length])));
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby="filter-h">
      <button type="button" tabIndex={-1} className="backdrop sheet-in absolute inset-0 bg-ink/50" onClick={close} aria-label="Close filters" />
      <div ref={box} className="drawer-in absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between border-b-2 border-blue px-5 py-3">
          <h2 id="filter-h">Filter</h2>
          <button type="button" onClick={close} className="btn btn-line min-h-11 px-4">Close</button>
        </div>
        <div className="sheet-scroll flex-1 px-5">
          {f.facets.map((facet) => {
            const isOpen = !shut[facet.key];
            return (
              <section key={facet.key} className="border-b border-line py-1">
                <h3>
                  <button type="button" className="fold fold-top" aria-expanded={isOpen} aria-controls={`fsec-${facet.key}`} onClick={() => setShut((s) => ({ ...s, [facet.key]: isOpen }))}>
                    <span className="min-w-0 flex-1 text-left">{facet.name}{facet.chosen.length > 0 && <span className="t-small block font-sans font-normal text-mute">{facet.chosen.map((id) => facet.options.find((o) => o.id === id)?.label).join(", ")}</span>}</span>
                    <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}><path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
                  </button>
                </h3>
                {isOpen && <div id={`fsec-${facet.key}`} className="pb-3"><Options facet={facet} f={f} idPrefix="sheet" /></div>}
              </section>
            );
          })}
          {f.sizeWaits && <p className="py-3 text-mute">{SIZE_WAITS}</p>}
        </div>
        <div className="flex items-center gap-4 border-t-2 border-blue px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button type="button" className="link tap shrink-0 aria-disabled:text-mute aria-disabled:no-underline" onClick={() => { if (f.count) f.clear(); }} aria-disabled={!f.count}>Clear all</button>
          <button type="button" className="btn btn-line flex-1" onClick={close}>Show {items(f.results.length)}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Everything above a filtered list: the filters (a sheet on phones, a line of buttons on desktop), sort, the filters
 * in use as tags you can remove, and how many items that leaves.
 */
export function FilterTools({ f, idPrefix = "list" }: { f: Filters; idPrefix?: string }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const sheetOpen = !!(loc.state as { filterSheet?: boolean } | null)?.filterSheet;

  // The sheet is a history entry of its own. Closing it (Back, Close, Show, Escape) steps back out of that entry;
  // the step back lands on the address from before the sheet, so the latest choice is written over it again.
  const wasOpen = useRef(sheetOpen);
  useEffect(() => {
    if (sheetOpen && !wasOpen.current) { written.path = loc.pathname; written.search = loc.search; }
    if (wasOpen.current && !sheetOpen && written.path === loc.pathname && loc.search !== written.search) {
      navigate({ pathname: loc.pathname, search: written.search, hash: loc.hash }, { replace: true, state: { keepScroll: true } });
    }
    wasOpen.current = sheetOpen;
  }, [sheetOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // A reload keeps the history entry's state: start with the sheet shut.
  useEffect(() => { if (sheetOpen) navigate({ pathname: loc.pathname, search: loc.search, hash: loc.hash }, { replace: true, state: { keepScroll: true } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openSheet = () => navigate({ pathname: loc.pathname, search: loc.search, hash: loc.hash }, { state: { filterSheet: true, keepScroll: true } });
  const closeSheet = () => navigate(-1);

  const root = useRef<HTMLDivElement>(null);
  const hasFilters = f.facets.length > 0;
  const canSort = f.tools;
  if (!hasFilters && !canSort) return null;

  return (
    <div ref={root} className="filters mt-4">
      <div className="flex items-center justify-between gap-3 lg:flex-wrap lg:gap-x-4 lg:gap-y-2">
        {hasFilters && (
          <button type="button" className="tool-btn lg:hidden" onClick={openSheet} aria-haspopup="dialog" aria-expanded={sheetOpen} data-on={f.count > 0}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            Filter{f.count > 0 && <span className="num">({f.count})</span>}
          </button>
        )}
        {hasFilters && <FilterBar f={f} />}
        {canSort && <SortSelect f={f} id={`${idPrefix}-sort`} />}
      </div>
      {f.applied.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filters in use">
          {f.applied.map((a, i) => (
            <button key={`${a.key}-${a.id}`} type="button" className="tag" onClick={() => { f.toggle(a.key, a.id); refocus(root.current, i); }} aria-label={`Remove filter: ${a.label}`}>
              {a.label}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.75" /></svg>
            </button>
          ))}
          <button type="button" className="link tap px-1" onClick={() => { f.clear(); refocus(root.current, 0); }}>Clear all</button>
        </div>
      )}
      <p className="num mt-3 text-mute" aria-live="polite" aria-atomic="true">
        {f.count > 0 ? `${items(f.results.length)} of ${f.total}` : items(f.total)}
      </p>
      {sheetOpen && hasFilters && <FilterSheet f={f} close={closeSheet} />}
    </div>
  );
}

/** What a filtered list says when nothing is left. */
export function NoMatch({ f }: { f: Filters }) {
  return (
    <div className="measure mt-4 border-t-2 border-blue pt-4">
      <p className="font-semibold">No items match these filters.</p>
      <p className="mt-1 text-mute">Remove a filter above, or clear them all to see every item again.</p>
      <button type="button" className="btn btn-line mt-3" onClick={() => { f.clear(); refocus(document.querySelector<HTMLElement>(".filters"), 0); }}>Clear all filters</button>
    </div>
  );
}
