import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "./Logo";
import { useCart } from "../lib/cart";
import { SchoolSearch } from "./SchoolFinder";
import { VLink } from "./VLink";
import { storefront } from "../lib/shopify";
import { DesktopMenu, useMenu } from "./Menu";
import { Icon } from "./Glyph";

/** The basket's count. It bumps once when the number goes up, so an add is seen to land. */
export function Count({ n }: { n: number }) {
  const was = useRef(n);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    if (n > was.current) { setBump(true); const t = window.setTimeout(() => setBump(false), 340); was.current = n; return () => window.clearTimeout(t); }
    was.current = n;
  }, [n]);
  return <span className="count" data-bump={bump} data-zero={n === 0}>{n}</span>;
}

/** The header is the school search: a compact blue bar with the lockup, the field and the basket on every page.
    On desktop the categories run under them and the bar stays on screen; on phones it scrolls away and the bottom
    bar carries Schools, Shop and Basket. */
export function Header() {
  const { count, setOpen } = useCart();
  return (
    <header className="bar on-blue">
      <div className="wrap bar-row">
        <Link to="/" aria-label="I&A Schoolwear home" className="lockup"><Logo white className="" /></Link>
        <div className="bar-search"><SchoolSearch id="school-field" /></div>
        <div className="bar-side max-lg:col-start-2 max-lg:row-start-1">
          {storefront.mode === "demo" && <span className="bar-note max-[359px]:hidden" title="Preview catalogue: checkout opens once the shop is connected">Preview</span>}
          <button type="button" onClick={() => setOpen(true)} className="bar-btn">
            <Icon name="basket" /><span className="bar-word">Basket</span><span className="sr-only lg:hidden">Basket</span> <Count n={count} /><span className="sr-only"> {count === 1 ? "item" : "items"}</span>
          </button>
        </div>
      </div>
      <DesktopMenu />
    </header>
  );
}

/** Phones: three places, fixed at the bottom: Schools, Shop (every category, from any point on a long page) and
    the basket. Labelled, and the current one is marked (NN/g: visible navigation, four or five items at most). */
export function TabBar() {
  const { count, setOpen } = useCart();
  const menu = useMenu();
  const { pathname } = useLocation();
  const onSchools = pathname === "/" || pathname.startsWith("/schools");
  return (
    <nav className="tabbar" aria-label="Shop">
      <VLink to="/schools" aria-current={onSchools ? "page" : undefined}><Icon name="school" />Schools</VLink>
      <button type="button" onClick={() => menu.setOpen(true)} aria-haspopup="dialog" aria-expanded={menu.open}><Icon name="shop" />Shop</button>
      <button type="button" onClick={() => setOpen(true)}><Icon name="basket" /><span>Basket <Count n={count} /><span className="sr-only"> {count === 1 ? "item" : "items"}</span></span></button>
    </nav>
  );
}
