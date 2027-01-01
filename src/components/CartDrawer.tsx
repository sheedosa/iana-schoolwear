import { useCart } from "../lib/cart";
import { formatPrice, storefront } from "../lib/shopify";
import { Thumb } from "./ProductRow";
import { Stepper, pricedBySize, pricedInStore } from "./OrderTable";
import { SITE } from "../data/site";
import { useEffect } from "react";
import { useSheet } from "../lib/sheet";
import { Link } from "react-router-dom";
import { GlyphArt, Icon } from "./Glyph";
import { quiet } from "../lib/quiet";
import { useSchools } from "../lib/school";

export function CartDrawer() {
  const { cart, open: asked, setOpen, update } = useCart();
  // A quiet add (from a row of a list) keeps the basket shut: see lib/quiet.ts.
  const open = asked && quiet.n === 0;
  const { chosen } = useSchools();
  useSheet(open, () => setOpen(false), "basket"); // the page behind stays still; Back closes the basket
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const path = window.location.pathname;
    const box = () => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Basket"] aside');
    box()?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      const el = box();
      if (e.key !== "Tab" || !el) return;
      // Keep Tab inside the basket while it is open.
      const stops = [...el.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      const first = stops[0], last = stops[stops.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !el.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !el.contains(at))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); if (window.location.pathname === path && opener?.isConnected) opener.focus(); };
  }, [open, setOpen]);
  if (!open) return null;

  // Where a price changes with the size, the data holds only the lowest, so that line and any total with it are
  // "from" prices. A connected store sends its own subtotal for the sizes chosen; the preview adds up lowest prices.
  const anyFrom = cart.lines.some((l) => pricedBySize(l.product));
  const empty = cart.lines.length === 0;
  const lineSum = (l: (typeof cart.lines)[number]) => pricedInStore(l.product) ? "Price in store" : `${pricedBySize(l.product) ? "from " : ""}${formatPrice(l.product.priceMin * l.quantity)}`;
  const call = <a href={`tel:${SITE.phoneIntl}`} className="link tap-pad whitespace-nowrap">{SITE.phone}</a>;

  // A line that reaches 0 is taken out. Focus goes to the line that takes its place (or the one before, or Close),
  // so it stays inside the basket instead of falling back to the top of the page.
  const change = async (id: string, index: number, qty: number) => {
    await update(id, qty);
    if (qty > 0) return;
    requestAnimationFrame(() => {
      const box = document.querySelector<HTMLElement>('[role="dialog"][aria-label="Basket"] aside');
      if (!box || box.contains(document.activeElement)) return;
      const rows = box.querySelectorAll<HTMLElement>("li");
      const next = rows[Math.min(index, rows.length - 1)];
      (next?.querySelector<HTMLElement>(".qty button") ?? box.querySelector<HTMLElement>("button"))?.focus();
    });
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Basket">
      <button type="button" tabIndex={-1} className="backdrop sheet-in absolute inset-0" onClick={() => setOpen(false)} aria-label="Close basket" />
      <aside className="drawer-in absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white pr-[env(safe-area-inset-right)] shadow-[var(--lift)]">
        <div className="sheet-top pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h2>Your basket{!empty && <span className="count ml-2 align-middle">{cart.lines.reduce((a, l) => a + l.quantity, 0)}</span>}</h2>
          <button type="button" onClick={() => setOpen(false)} className="icon-btn" aria-label="Close basket"><Icon name="close" /></button>
        </div>
        <div className="sheet-scroll flex-1 px-4">
          {cart.lines.length === 0 ? (
            <div className="flex flex-col items-center px-2 py-12 text-center">
              <span className="glyph-box !h-20 !w-20 !bg-tint"><GlyphArt name="basket" size={48} /></span>
              <p className="h3 mt-5">Nothing in the basket yet</p>
              <p className="mt-1.5 max-w-[19rem] text-mute">Open your school's list and add what you need.</p>
              <Link to={chosen ? `/schools/${chosen.slug}` : "/schools"} replace onClick={() => setOpen(false)} className="btn btn-blue mt-5">{chosen ? `Open the ${chosen.short} list` : "Find your school"}</Link>
            </div>
          ) : (
            <ul>
              {cart.lines.map((l, i) => (
                <li key={l.id} className="flex gap-3 border-b border-line py-4">
                  <Thumb p={l.product} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{l.product.title}</p>
                    <p className="t-small text-mute">{l.size ? `Size ${l.size}` : "One size"}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Stepper value={l.quantity} onChange={(v) => void change(l.id, i, v)} label={`${l.product.title}${l.size ? `, size ${l.size}` : ""}`} max={99} />
                      <span className="price ml-auto">{lineSum(l)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!empty && (
          <div className="on-tint bg-tint px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="flex items-baseline justify-between"><span className="font-semibold">Subtotal</span><span className="price text-xl">{anyFrom && storefront.mode === "demo" ? "from " : ""}{formatPrice(cart.subtotal)}</span></div>
            {anyFrom && <p className="mt-1">{storefront.mode === "demo" ? "Prices marked “from” change with the size. The final price for your size is confirmed at checkout." : "A line marked “from” shows the lowest price. The subtotal is for the sizes you chose."}</p>}
            <p className="mt-1 text-mute">{cart.subtotal >= SITE.delivery.freeOver ? "Free delivery on this order." : `Free delivery at £${SITE.delivery.freeOver}. School drop-off £${SITE.delivery.schoolDropOff}, or collect in Tooting.`}</p>
            {storefront.mode === "shopify" && cart.checkoutUrl ? (
              <>
                <a href={cart.checkoutUrl} className="btn btn-buy mt-4 w-full">Go to secure checkout</a>
                <p className="t-small mt-3 text-mute">Payment options, including Klarna Pay in 3, are shown at checkout.</p>
              </>
            ) : (
              <p role="status" className="msg mt-4">Online checkout opens when the shop connects its store. To order now, call {call}.</p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
