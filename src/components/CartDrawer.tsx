import { useCart } from "../lib/cart";
import { formatPrice, storefront } from "../lib/shopify";
import { Thumb } from "./ProductRow";
import { Stepper, pricedBySize, pricedInStore } from "./OrderTable";
import { SITE } from "../data/site";
import { useEffect } from "react";
import { useSheet } from "../lib/sheet";

export function CartDrawer() {
  const { cart, open, setOpen, update } = useCart();
  useSheet(open, () => setOpen(false), "basket"); // the page behind stays still; Back closes the basket
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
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
    return () => { document.removeEventListener("keydown", onKey); if (opener?.isConnected) opener.focus(); };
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
      <button type="button" tabIndex={-1} className="backdrop sheet-in absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} aria-label="Close basket" />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l-2 border-blue bg-white pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] drawer-in">
        <div className="flex items-center justify-between border-b-2 border-blue px-5 py-3">
          <h2>Your basket</h2>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-line min-h-11 px-4">Close</button>
        </div>
        <div className="sheet-scroll flex-1 px-5">
          {cart.lines.length === 0 ? (
            <p className="py-4 text-mute">Nothing in the basket yet. Open your school's list and add what you need.</p>
          ) : (
            <ul>
              {cart.lines.map((l, i) => (
                <li key={l.id} className="flex gap-3.5 border-b border-line py-3">
                  <Thumb p={l.product} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{l.product.title}</p>
                    <p className="t-small text-mute">{l.size ? `Size ${l.size}` : "One size"}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Stepper value={l.quantity} onChange={(v) => void change(l.id, i, v)} label={`${l.product.title}${l.size ? `, size ${l.size}` : ""}`} max={99} />
                      <span className="num ml-auto font-semibold">{lineSum(l)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!empty && (
          <div className="border-t-2 border-blue px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="flex items-baseline justify-between"><span className="font-semibold">Subtotal</span><span className="num text-2xl font-semibold">{anyFrom && storefront.mode === "demo" ? "from " : ""}{formatPrice(cart.subtotal)}</span></div>
            {anyFrom && <p className="mt-1">{storefront.mode === "demo" ? "Prices marked “from” change with the size. The final price for your size is confirmed at checkout." : "A line marked “from” shows the lowest price. The subtotal is for the sizes you chose."}</p>}
            <p className="mt-1 text-mute">{cart.subtotal >= SITE.delivery.freeOver ? "Free delivery on this order." : `Free delivery at £${SITE.delivery.freeOver}. School drop-off £${SITE.delivery.schoolDropOff}, or collect in Tooting.`}</p>
            {storefront.mode === "shopify" && cart.checkoutUrl ? (
              <>
                <a href={cart.checkoutUrl} className="btn btn-buy mt-4 w-full">Go to secure checkout</a>
                <p className="t-small mt-3 text-mute">Payment options, including Klarna Pay in 3, are shown at checkout.</p>
              </>
            ) : (
              <p role="status" className="mt-4 border-t border-line pt-3 font-medium">Online checkout opens when the shop connects its store. To order now, call {call}.</p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
