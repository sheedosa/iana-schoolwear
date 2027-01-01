import { useEffect, useMemo, useState } from "react";
import { sortSizes, storefront, type Product, type School } from "./shopify";
import { firstPhoto } from "./photo-rules";
import { boot, bootProducts } from "./preload";
import { useCart } from "./cart";

// A school's essentials: the one-tap kit. This is the v11 bundle logic from SchoolPage, moved here unchanged so the
// school page, Home's saved-school card and the menu all count the same items. Nothing here says an item is
// compulsory: it is the priced, photographed crested garments parents usually start with.

const ESSENTIAL_TYPES = ["Sweatshirts", "Knitwear", "Polo shirts", "PE kit"]; // the order parents usually start in

/** Where a price changes with the size the data holds only the lowest and the highest, so any single figure for
    such an item, or a total with one in it, is a "from" price. */
export const pricedBySize = (p: Product) => p.priceMax > p.priceMin;
/** An item the shop prices at the counter (the data carries 0): it cannot be ordered here. */
export const pricedInStore = (p: Product) => p.priceMin <= 0;

export type Kit = { bundle: Product[]; sizes: string[]; show: boolean };

/** The kit for one school's crested products: three at most, one per type, and only sizes every one comes in. */
export function kitOf(products: Product[]): Kit {
  const bundle: Product[] = [];
  const ok = (p: Product) => p.priceMin > 0 && !!firstPhoto(p) && p.available;
  for (const t of ESSENTIAL_TYPES) {
    const p = products.find((x) => x.productType === t && ok(x) && !bundle.includes(x));
    if (p) bundle.push(p);
    if (bundle.length === 3) break;
  }
  const sized = bundle.filter((p) => p.sizes.length);
  const sizes = sized.length ? sortSizes(sized[0].sizes.filter((s) => sized.every((p) => p.sizes.includes(s)))) : [];
  const show = bundle.length >= 2 && (sizes.length > 0 || bundle.every((p) => !p.sizes.length));
  return { bundle, sizes, show };
}

const WORDS = ["", "one", "two", "three", "four"];
export const countWord = (n: number) => WORDS[n] || String(n);
/** "both" for two, "all three" for three. */
export const allWord = (n: number) => (n === 2 ? "both" : `all ${countWord(n)}`);

/** How many of a kit's items are in the basket now. The basket is read after the page has mounted, so the first
    render always says none. */
export function useKitProgress(bundle: Product[]) {
  const { cart } = useCart();
  return useMemo(() => {
    const have = new Set(cart.lines.filter((l) => l.quantity > 0).map((l) => l.product.handle));
    return { have, done: bundle.filter((p) => have.has(p.handle)).length };
  }, [cart, bundle]);
}

/** The kit of a school named by its slug (Home's saved card, the menu's school column). */
export function useSchoolKit(school: School | undefined) {
  const slug = school?.slug;
  const [products, setProducts] = useState<Product[]>(() => (slug ? bootProducts({ school: slug }) : []));
  useEffect(() => {
    if (!slug) { setProducts([]); return; }
    setProducts(bootProducts({ school: slug }));
    if (!boot.products.length) storefront.products({ school: slug }).then(setProducts).catch(() => {});
  }, [slug]);
  const kit = useMemo(() => kitOf(products), [products]);
  const progress = useKitProgress(kit.bundle);
  return { ...kit, ...progress, products };
}
