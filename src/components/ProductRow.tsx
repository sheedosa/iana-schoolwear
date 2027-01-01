import { useRef, useState } from "react";
import { VLink, productVT } from "./VLink";
import { OrderTable, pricedInStore } from "./OrderTable";
import { SITE } from "../data/site";
import { useCart } from "../lib/cart";
import { priceLabel, sortSizes, StorefrontError, type Product, type School } from "../lib/shopify";
import { smallImg } from "../lib/img";
import { firstPhoto } from "../lib/photo-rules";
import { GlyphArt, glyphFor, Icon } from "./Glyph";
import { useQuietAdd } from "../lib/quiet";

/** The garment name without the school in front: "St Anne's polo shirt" -> "Polo shirt". */
export function garmentName(p: Product, school?: School) {
  let t = p.title;
  if (school) {
    for (const n of [school.name, school.short, school.short.replace(/'s$/, "")]) {
      if (t.toLowerCase().startsWith(n.toLowerCase())) { t = t.slice(n.length).trim(); break; }
    }
  }
  return t ? t[0].toUpperCase() + t.slice(1) : p.productType;
}

/** "£12 to £14": the store's price label, with the range written as words. */
const priceTexts = new Map<string, string>(); // the store's formatter is slow to build: ask once per price
export const priceText = (p: Product) => {
  const key = `${p.priceMin}|${p.priceMax}|${p.currency}`;
  let t = priceTexts.get(key);
  if (t === undefined) { t = priceLabel(p).replace(" – ", " to "); priceTexts.set(key, t); }
  return t;
};

/** "3–4 yrs to 13 yrs", "One size", or nothing when the product has no size option. */
export function sizeRange(p: Product) {
  if (!p.sizes.length) return "";
  const s = sortSizes(p.sizes);
  return s.length === 1 ? s[0] : `${s[0]} to ${s[s.length - 1]}`;
}

/** The picture at the start of a line: the product's own photo, or the garment drawn where there is none yet. */
export function Thumb({ p, shared = false, eager = false, small = false }: { p: Product; shared?: boolean; eager?: boolean; small?: boolean }) {
  const img = firstPhoto(p);
  return (
    <span className={`thumb ${small ? "thumb-sm" : ""}`} data-drawn={!img} style={shared ? productVT(p.handle) : undefined} aria-hidden>
      {img ? <img {...smallImg(img, small ? 56 : 64)} alt="" loading={eager ? undefined : "lazy"} /> : <GlyphArt name={glyphFor(`${p.title} ${p.productType}`)} size={40} />}
    </span>
  );
}

/** One product as one line: picture, name, sizes, price, Add. "Add" opens the size and quantity table under the line;
    a product with no size goes straight into the basket. An add from a row is quiet: the basket stays shut, the row
    says what went in and how many of this item the basket holds, and offers the basket. */
export function ProductRow({ p, school, showSchool = false }: { p: Product; school?: School; showSchool?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState(0); // how many the last add put in: the row's own confirmation
  const { cart, setOpen: openBasket } = useCart();
  const add = useQuietAdd();
  const btn = useRef<HTMLButtonElement>(null);
  const name = school && !showSchool ? garmentName(p, school) : p.title;
  const meta = [sizeRange(p), p.brand ? `by ${p.brand}` : "", !firstPhoto(p) ? "no photo yet" : ""].filter(Boolean).join(", ");
  const direct = p.sizes.length <= 1; // nothing to choose: one tap adds one
  const panel = `sizes-${p.handle}`;
  const inStore = pricedInStore(p); // priced at the counter: the line gives the number to call, and no Add
  const held = cart.lines.filter((l) => l.product.handle === p.handle).reduce((a, l) => a + l.quantity, 0);

  const onAdd = async () => {
    if (!direct) { setOpen(!open); setAdded(0); return; }
    setBusy(true); setErr(null);
    try { await add(p.handle, p.sizes[0] ?? null); setAdded(1); }
    catch (e) { setErr(e instanceof StorefrontError ? e.message : "Couldn't add that to your basket. Please try again."); }
    finally { setBusy(false); }
  };

  return (
    <li className="row" data-open={open}>
      <div className="item-line">
        <Thumb p={p} shared />
        <div className="row-text min-w-0">
          <VLink to={`/products/${p.handle}`} className="row-link row-name">{name}</VLink>
          {meta && <p className="t-small text-mute">{meta[0].toUpperCase() + meta.slice(1)}</p>}
          <p className="price whitespace-nowrap">{priceText(p)}</p>
        </div>
        {inStore ? <span aria-hidden /> : p.available ? (
          <button ref={btn} type="button" onClick={onAdd} disabled={busy} aria-expanded={direct ? undefined : open} aria-controls={direct ? undefined : panel} aria-label={`${open ? "Close sizes for" : "Add"} ${p.title}`} className="btn btn-tint btn-add">
            {busy ? "Adding…" : <>Add{!direct && <Icon name="down" size={18} />}</>}
          </button>
        ) : (
          <span className="t-small justify-self-end text-right text-mute">Out of stock<br />online</span>
        )}
      </div>
      {inStore && <p className="pb-3">The shop gives you the price for this one. Call <a href={`tel:${SITE.phoneIntl}`} className="link tap-pad whitespace-nowrap">{SITE.phone}</a> or come in.</p>}
      {err && <p role="alert" className="msg mb-3">{err}</p>}
      <p role="status" className={added > 0 || held > 0 ? "row-held flex flex-wrap items-center gap-x-3 pb-2" : "sr-only"}>
        {(added > 0 || held > 0) && <>
          <span className="inline-flex items-center gap-1.5 font-semibold text-navy"><Icon name="tick" size={20} />{added > 0 ? `${added} added. ` : ""}{held} in your basket</span>
          <button type="button" className="link tap" onClick={() => openBasket(true)}>View basket</button>
        </>}
      </p>
      {open && (
        <div id={panel} className="row-sizes on-tint">
          <OrderTable p={p} idPrefix={p.handle} onAdded={(n) => { setAdded(n); setOpen(false); requestAnimationFrame(() => btn.current?.focus({ preventScroll: true })); }} />
        </div>
      )}
    </li>
  );
}

/** A list of product rows under one blue rule. */
export function ProductRows({ products, school, showSchool }: { products: Product[]; school?: School; showSchool?: boolean; reveal?: boolean }) {
  return <ul className="rows">{products.map((p) => <ProductRow key={p.handle} p={p} school={school} showSchool={showSchool} />)}</ul>;
}
