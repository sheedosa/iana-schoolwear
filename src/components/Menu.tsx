import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { storefront, type Product } from "../lib/shopify";
import { boot } from "../lib/preload";
import { CATEGORIES, subTypes } from "../lib/catalog";
import { useSchools } from "../lib/school";
import { useSheet, useTrap } from "../lib/sheet";
import { NotListed, SchoolMark, schoolStatus } from "./SchoolFinder";
import { SITE } from "../data/site";

// The menu: product categories are the top level on phone and desktop (Baymard: 33% of sites bury them under one
// "Shop" item on phones). Each opens the garment types it holds, read from the products, and a type goes to the
// listing with that filter already applied. Schools comes first: the school is how a parent starts.

export const HELP = [
  { to: "/size-guide", label: "Size guide" },
  { to: "/delivery", label: "Delivery and returns" },
  { to: "/about", label: "About the shop" },
];

const Ctx = createContext<{ open: boolean; setOpen: (v: boolean) => void } | null>(null);
export function MenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
}
export function useMenu() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMenu outside MenuProvider");
  return c;
}

/** The products the menu counts: what was fetched before React began, or the store's answer if that was empty. */
function useProducts() {
  const [products, setProducts] = useState<Product[]>(() => boot.products);
  useEffect(() => { if (!boot.products.length) storefront.products().then(setProducts).catch(() => {}); }, []);
  return products;
}

const TOP = [{ id: "schools", label: "Schools" }, ...CATEGORIES.map((c) => ({ id: c.id as string, label: c.label as string }))];
const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

/** The menu category a page belongs to, so the bar and the sheet can mark it (Baymard: 96% of desktop sites and
    94% of mobile sites do not mark the current category). Home is the list of schools. */
function currentCategory(pathname: string): string | null {
  const path = pathname.replace(/\/$/, "");
  if (path === "" || path.startsWith("/schools")) return "schools";
  const list = /^\/collections\/([^/]+)/.exec(path)?.[1];
  return list && TOP.some((t) => t.id === list) ? list : null;
}

// A mouse resting on a category opens its panel after this pause, and moves the open panel to another category
// after the same pause: Baymard's range is 300 to 500ms, so a pointer crossing the bar on its way down opens nothing.
const HOVER_MS = 300;

/** The links inside one category, for the desktop panel and the phone sheet alike. */
function CategoryLinks({ id, products, onGo, replace = false, cols = false }: { id: string; products: Product[]; onGo?: () => void; replace?: boolean; cols?: boolean }) {
  const { schools } = useSchools();
  if (id === "schools") {
    return (
      <>
        <ul className={`menu-list ${cols ? "menu-cols-schools" : ""}`}>
          {schools.map((s) => (
            <li key={s.slug}>
              <Link to={`/schools/${s.slug}`} replace={replace} onClick={onGo} className="menu-line">
                <SchoolMark school={s} size="mark-sm" />
                <span className="min-w-0 flex-1 leading-tight"><span className="name block !font-medium">{s.name}</span><span className="t-small block text-mute">{schoolStatus(s)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex flex-wrap items-center gap-x-6"><Link to="/schools" replace={replace} onClick={onGo} className="link tap">All schools</Link><span className="text-mute"><NotListed /></span></p>
      </>
    );
  }
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const { n, types } = subTypes(products, id);
  return (
    <>
      <ul className={`menu-list ${cols ? "menu-cols" : ""}`}>
        {types.map((t) => (
          <li key={t.id}>
            <Link to={`/collections/${id}?type=${t.id}`} replace={replace} onClick={onGo} className="menu-line justify-between">
              <span>{t.label}</span><span className="num text-mute">{t.n}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2"><Link to={`/collections/${id}`} replace={replace} onClick={onGo} className="link tap">{cat.all}, {items(n)}</Link></p>
    </>
  );
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}><path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
);

/** Desktop: the categories in the blue bar, each opening its panel under the bar. A mouse opens a panel after a
    short pause (so passing over the bar opens nothing); a click, Enter or Space opens it too; Escape closes it. */
export function DesktopMenu() {
  const products = useProducts();
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef(0);
  const byHover = useRef(0);
  const nav = useRef<HTMLElement>(null);
  const { key, pathname } = useLocation();
  const current = currentCategory(pathname);
  const intoPanel = useRef(false); // ArrowDown opened the panel: put focus on its first link once it is drawn
  useEffect(() => { setOpen(null); }, [key]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open || !intoPanel.current) return;
    intoPanel.current = false;
    document.querySelector<HTMLElement>("#menu-panel a[href]")?.focus();
  }, [open]);

  // The panel follows its button in the Tab order (WAI-ARIA disclosure navigation): Tab from the open category goes
  // into its panel, Tab from the panel's last link goes on to the next category, and Shift+Tab does the reverse.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = document.activeElement as HTMLElement | null;
    const btn = (id: string | null) => (id ? document.getElementById(`menu-btn-${id}`) : null);
    const links = () => [...document.querySelectorAll<HTMLElement>("#menu-panel a[href]")];
    const onBtn = TOP.find((t) => btn(t.id) === at)?.id ?? null;
    if (e.key === "ArrowDown" && onBtn) {
      e.preventDefault();
      if (open === onBtn) links()[0]?.focus();
      else { intoPanel.current = true; window.clearTimeout(timer.current); setOpen(onBtn); }
      return;
    }
    if (e.key !== "Tab" || !open) return;
    const list = links();
    if (!list.length) return;
    const after = TOP[TOP.findIndex((t) => t.id === open) + 1]?.id ?? null;
    if (!e.shiftKey && onBtn === open) { e.preventDefault(); list[0].focus(); }
    else if (e.shiftKey && at === list[0]) { e.preventDefault(); btn(open)?.focus(); }
    else if (!e.shiftKey && at === list[list.length - 1]) {
      const next = btn(after) ?? nav.current?.querySelector<HTMLElement>(".menu-help");
      if (next) { e.preventDefault(); next.focus(); }
    }
    else if (e.shiftKey && ((after && onBtn === after) || (!after && at === nav.current?.querySelector(".menu-help")))) { e.preventDefault(); list[list.length - 1].focus(); }
  };
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { const was = open; setOpen(null); document.getElementById(`menu-btn-${was}`)?.focus(); } };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(fn, ms); };
  const enter = (id: string) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    later(() => { setOpen(id); byHover.current = Date.now(); }, HOVER_MS);
  };
  const leave = (e: React.PointerEvent) => { if (e.pointerType === "mouse") later(() => setOpen(null), 300); };

  return (
    <nav ref={nav} aria-label="Shop" className="hidden lg:block" onKeyDown={onKeyDown} onPointerLeave={leave} onPointerEnter={() => window.clearTimeout(timer.current)}
      onBlur={(e) => { if (!nav.current?.contains(e.relatedTarget as Node)) setOpen(null); }}>
      <div className="wrap flex h-11 items-stretch justify-between gap-6">
        <ul className="flex items-stretch gap-1">
          {TOP.map((t) => {
            const isOpen = open === t.id;
            return (
              <li key={t.id} className="flex">
                <button
                  id={`menu-btn-${t.id}`}
                  type="button"
                  className="menu-btn"
                  aria-expanded={isOpen}
                  aria-controls="menu-panel"
                  aria-current={current === t.id ? "true" : undefined}
                  onPointerEnter={enter(t.id)}
                  onClick={() => {
                    // A panel the mouse has only just opened stays open when the same pointer clicks.
                    if (isOpen && Date.now() - byHover.current < 600) return;
                    window.clearTimeout(timer.current);
                    setOpen(isOpen ? null : t.id);
                  }}
                >
                  <span>{t.label}</span><Chevron open={isOpen} />
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="flex items-stretch gap-5">
          {HELP.slice(0, 2).map((h) => <li key={h.to} className="flex"><NavLink to={h.to} className="menu-help">{h.label}</NavLink></li>)}
        </ul>
      </div>
      {open && (
        <>
          <div className="menu-dim sheet-in" aria-hidden />
          <div id="menu-panel" className="menu-panel panel-in" role="region" aria-label={`${TOP.find((t) => t.id === open)?.label} menu`}>
            <div className="wrap py-5">
              <CategoryLinks id={open} products={products} cols onGo={() => setOpen(null)} />
            </div>
          </div>
        </>
      )}
    </nav>
  );
}

/** Phones: a full-height sheet. The categories first, each opening its types; then the help pages and the shop. */
export function MenuSheet() {
  const { open, setOpen } = useMenu();
  const products = useProducts();
  const box = useRef<HTMLDivElement>(null);
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const { key, pathname } = useLocation();
  const current = currentCategory(pathname);
  const close = () => setOpen(false);
  useSheet(open, close, "menu");
  useTrap(open, box, close);
  useEffect(() => { setOpen(false); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) setUnfolded(null); }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby="menu-h">
      <button type="button" tabIndex={-1} className="backdrop sheet-in absolute inset-0 bg-ink/50" onClick={close} aria-label="Close menu" />
      <div ref={box} className="menu-in absolute inset-y-0 left-0 flex w-full max-w-md flex-col bg-white pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between border-b-2 border-blue px-5 py-3">
          <h2 id="menu-h">Menu</h2>
          <button type="button" onClick={close} className="btn btn-line min-h-11 px-4">Close</button>
        </div>
        <div className="sheet-scroll flex-1 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <ul>
            {TOP.map((t) => {
              const isOpen = unfolded === t.id;
              return (
                <li key={t.id} className="border-b border-line">
                  <button type="button" className="fold fold-top" aria-expanded={isOpen} aria-controls={`menu-sec-${t.id}`} aria-current={current === t.id ? "true" : undefined} onClick={() => setUnfolded(isOpen ? null : t.id)}>
                    <span className="flex-1 text-left">{t.label}</span><Chevron open={isOpen} />
                  </button>
                  {isOpen && <div id={`menu-sec-${t.id}`} className="panel-in pb-3"><CategoryLinks id={t.id} products={products} replace /></div>}
                </li>
              );
            })}
            <li className="border-b border-line"><Link to="/collections/all" replace className="fold fold-top">All uniform</Link></li>
          </ul>
          <ul className="mt-5">
            {HELP.map((h) => <li key={h.to}><Link to={h.to} replace className="link tap">{h.label}</Link></li>)}
          </ul>
          <p className="mt-4 text-mute">{SITE.address.street}, {SITE.address.area}. {SITE.hours}. <a href={`tel:${SITE.phoneIntl}`} className="link tap-pad whitespace-nowrap">{SITE.phone}</a></p>
        </div>
      </div>
    </div>
  );
}
