import { Link, useLocation } from "react-router-dom";
import { Logo } from "./Logo";
import { useCart } from "../lib/cart";
import { useSchools } from "../lib/school";
import { SchoolMark, SchoolSearch, schoolStatus } from "./SchoolFinder";
import { VLink } from "./VLink";
import { storefront } from "../lib/shopify";
import { DesktopMenu, useMenu } from "./Menu";

const MenuIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>;

/** The header is the school search: a solid blue bar with the lockup, the field and the basket, and (v10) the menu:
    the categories along the bar on desktop, a Menu button on phones. Under it, one white line names the school you
    chose (remembered on this device). On desktop only the bar stays on screen as the page scrolls. */
export function Header() {
  const { count, setOpen } = useCart();
  const menu = useMenu();
  const { chosen } = useSchools();
  const { pathname } = useLocation();
  // Home and /schools already say "pick your school" above the list: the empty line would say it twice.
  const onList = pathname === "/" || pathname.replace(/\/$/, "") === "/schools";
  return (
    <>
      <header className="bar on-blue z-40 lg:sticky lg:top-0">
        <div className="wrap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 lg:h-16 lg:grid-cols-[212px_minmax(0,1fr)_auto] lg:gap-x-8 lg:py-0">
          <Link to="/" aria-label="I&A Schoolwear home" className="tap min-w-0"><Logo white className="h-auto w-full max-w-[212px]" /></Link>
          <div className="flex items-center gap-3 lg:hidden">
            {storefront.mode === "demo" && <span className="t-small font-medium max-[359px]:hidden" title="Preview catalogue: checkout opens once the shop is connected">Preview</span>}
            <button type="button" onClick={() => menu.setOpen(true)} className="bar-btn" aria-haspopup="dialog" aria-expanded={menu.open}><MenuIcon />Menu</button>
          </div>
          <div className="col-span-2 lg:col-span-1 lg:max-w-[640px]"><SchoolSearch id="school-field" /></div>
          <div className="hidden items-center gap-4 lg:flex">
            {storefront.mode === "demo" && <span className="t-small font-medium" title="Preview catalogue: checkout opens once the shop is connected">Preview</span>}
            <button type="button" onClick={() => setOpen(true)} className="bar-btn" aria-label={`Basket, ${count} ${count === 1 ? "item" : "items"}`}>
              Basket <span className="count">{count}</span>
            </button>
          </div>
        </div>
        <DesktopMenu />
      </header>
      <div className={`schoolbar ${chosen ? "" : onList ? "hidden" : "hidden lg:block"}`} data-empty={!chosen} role="region" aria-label="Your school">
        <div className="wrap flex min-h-11 items-center gap-x-6">
          {chosen ? (
            <p className="flex min-w-0 flex-1 items-center gap-2.5">
              <SchoolMark school={chosen} size="mark-sm" eager />
              <VLink to={`/schools/${chosen.slug}`} className="tap min-w-0 font-semibold"><span className="truncate">{chosen.short}, {chosen.area}</span></VLink>
              <span className="hidden text-mute sm:inline">{schoolStatus(chosen)}</span>
              <VLink to="/schools" className="link tap shrink-0">Change school</VLink>
            </p>
          ) : (
            <p className="flex-1 text-mute">Type your school in the blue bar, or <VLink to="/schools" className="link">pick it from the list</VLink>.</p>
          )}
        </div>
      </div>
    </>
  );
}

/** Phones: three places, fixed at the bottom: Schools, the menu (every category, from any point on a long page)
    and the basket. Pages and the footer leave room for it. */
export function TabBar() {
  const { count, setOpen } = useCart();
  const menu = useMenu();
  const { pathname } = useLocation();
  const onSchools = pathname === "/" || pathname.startsWith("/schools");
  return (
    <nav className="tabbar" aria-label="Shop">
      <VLink to="/schools" aria-current={onSchools ? "page" : undefined}>Schools</VLink>
      <button type="button" onClick={() => menu.setOpen(true)} aria-haspopup="dialog" aria-expanded={menu.open}><MenuIcon />Menu</button>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Basket, ${count} ${count === 1 ? "item" : "items"}`}>Basket <span className="count">{count}</span></button>
    </nav>
  );
}
