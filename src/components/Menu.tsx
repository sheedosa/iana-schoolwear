import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { storefront, type Product } from "../lib/shopify";
import { boot } from "../lib/preload";
import { CATEGORIES, subTypes } from "../lib/catalog";
import { useSchools } from "../lib/school";
import { useSheet, useTrap } from "../lib/sheet";
import { NotListed, SchoolMark, schoolStatus } from "./SchoolFinder";
import { SITE } from "../data/site";
import { Glyph, glyphFor, Icon, type IconName } from "./Glyph";
import { YourSchool } from "./Kit";

// The menu: product categories are the top level on phone and desktop (Baymard: 33% of sites bury them under one
// "Shop" item on phones). Each opens the garment types it holds, read from the products, and a type goes to the
// listing with that filter already applied. Schools comes first: the school is how a parent starts.

export const HELP: { to: string; label: string; icon: IconName }[] = [
  { to: "/size-guide", label: "Size guide", icon: "ruler" },
  { to: "/delivery", label: "Delivery and returns", icon: "van" },
  { to: "/about", label: "About the shop", icon: "pin" },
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

/** The entries of one category: its schools with their marks, or its garment types with their glyphs and counts.
    The way to the whole category comes first and is a link (Baymard: "View all" first; no dead headings). */
function CategoryLinks({ id, products, onGo, replace = false, sheet = false }: { id: string; products: Product[]; onGo?: () => void; replace?: boolean; sheet?: boolean }) {
  const { schools, chosen } = useSchools();
  const grid = sheet ? "stiles" : "ptypes";
  const cell = sheet ? "stile" : "ptype";
  if (id === "schools") {
    return (
      <>
        {!sheet && <Link to="/schools" replace={replace} onClick={onGo} className="panel-all">All schools <span className="n num">{schools.length}</span></Link>}
        <ul className={grid}>
          {schools.map((s) => (
            <li key={s.slug}>
              <Link to={`/schools/${s.slug}`} replace={replace} onClick={onGo} className={cell} aria-current={chosen?.slug === s.slug ? "page" : undefined}>
                <SchoolMark school={s} size="mark-sm" />
                <span className="min-w-0"><span className="block">{s.short}</span><span className="t-small num block font-normal text-mute">{schoolStatus(s)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
        {sheet ? <Link to="/schools" replace={replace} onClick={onGo} className="link tap mt-1 font-semibold">All {schools.length} schools</Link> : <p className="mt-3 text-mute"><NotListed /></p>}
      </>
    );
  }
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const { n, types } = subTypes(products, id);
  return (
    <>
      {!sheet && <Link to={`/collections/${id}`} replace={replace} onClick={onGo} className="panel-all">{cat.all} <span className="n num">{items(n)}</span></Link>}
      <ul className={grid}>
        {types.map((t) => (
          <li key={t.id}>
            <Link to={`/collections/${id}?type=${t.id}`} replace={replace} onClick={onGo} className={cell}>
              <Glyph name={glyphFor(t.t)} />
              <span className="min-w-0">{t.label}</span>{" "}
              {!sheet && <span className="n num">{t.n}<span className="sr-only"> {t.n === 1 ? "item" : "items"}</span></span>}
            </Link>
          </li>
        ))}
      </ul>
      {sheet && <Link to={`/collections/${id}`} replace={replace} onClick={onGo} className="link tap mt-1 font-semibold">{cat.all}, {items(n)}</Link>}
    </>
  );
}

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
    <nav ref={nav} aria-label="Shop" className="nav" onKeyDown={onKeyDown} onPointerLeave={leave} onPointerEnter={() => window.clearTimeout(timer.current)}
      onBlur={(e) => { if (!nav.current?.contains(e.relatedTarget as Node)) setOpen(null); }}>
      <div className="wrap"><ul className="nav-row">
        {TOP.map((t) => {
          const isOpen = open === t.id;
          return (
            <li key={t.id}>
              <button
                id={`menu-btn-${t.id}`}
                type="button"
                className="nav-link"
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
                <span>{t.label}</span><Icon name="down" size={16} />
              </button>
            </li>
          );
        })}
        <li className="nav-gap" aria-hidden />
        {HELP.slice(0, 2).map((h) => <li key={h.to}><NavLink to={h.to} className="nav-link quiet menu-help">{h.label}</NavLink></li>)}
      </ul></div>
      {open && (
        <>
          <div className="menu-dim sheet-in" aria-hidden />
          <div id="menu-panel" className="menu-panel menu-drop" role="region" aria-label={`${TOP.find((t) => t.id === open)?.label} menu`}>
            <div className="wrap menu-grid">
              <div className="min-w-0"><CategoryLinks id={open} products={products} onGo={() => setOpen(null)} /></div>
              <YourSchool onGo={() => setOpen(null)} />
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
  const { schools, chosen } = useSchools();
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
      <button type="button" tabIndex={-1} className="backdrop sheet-in absolute inset-0" onClick={close} aria-label="Close menu" />
      <div ref={box} className="sheet-up">
        <div className="sheet-top">
          <h2 id="menu-h">Shop</h2>
          <button type="button" onClick={close} className="icon-btn" aria-label="Close menu"><Icon name="close" /></button>
        </div>
        <div className="sheet-scroll flex-1 px-[var(--gutter-l)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {chosen
            ? <Link to={`/schools/${chosen.slug}`} replace className="sheet-school"><SchoolMark school={chosen} /><span className="min-w-0"><span className="t-small block text-mute">Your school</span><span className="name block">{chosen.name}</span></span><Icon name="chev" className="text-blue-deep" /></Link>
            : <Link to="/schools" replace className="sheet-school"><Glyph name="crest" /><span className="min-w-0"><span className="name block">Choose your school</span><span className="t-small block text-mute">Its list opens with sizes and prices</span></span><Icon name="chev" className="text-blue-deep" /></Link>}
          <ul>
            {TOP.map((t) => {
              const isOpen = unfolded === t.id;
              const n = t.id === "schools" ? schools.length : subTypes(products, t.id).n;
              return (
                <li key={t.id}>
                  <button type="button" className={`fold fold-top ${isOpen ? "" : "fold-line"}`} aria-expanded={isOpen} aria-controls={`menu-sec-${t.id}`} aria-current={current === t.id ? "true" : undefined} onClick={() => setUnfolded(isOpen ? null : t.id)}>
                    <span>{t.label}</span><span className="n num">{n}</span><span className="pm" aria-hidden />
                  </button>
                  {isOpen && <div id={`menu-sec-${t.id}`} className="fold-body fold-in"><CategoryLinks id={t.id} products={products} replace sheet /></div>}
                </li>
              );
            })}
          </ul>
          <Link to="/collections/all" replace className="sheet-row"><Icon name="shop" /><span>All uniform</span><Icon name="chev" /></Link>
          {HELP.map((h) => <Link key={h.to} to={h.to} replace className="sheet-row"><Icon name={h.icon} /><span>{h.label}</span><Icon name="chev" /></Link>)}
          <a href={`tel:${SITE.phoneIntl}`} className="sheet-row"><Icon name="phone" /><span>Call the shop, <span className="num">{SITE.phone}</span></span><span /></a>
          <p className="pt-4 text-mute">{SITE.address.street}, {SITE.address.area}, {SITE.address.city} {SITE.address.postcode}. {SITE.hours}.</p>
        </div>
      </div>
    </div>
  );
}
