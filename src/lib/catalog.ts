import { COLLECTIONS, type Product } from "./shopify";

// The shape of the shop, read from the products themselves: the menu, the listings and the filters all come from
// here, so a garment type, a school or a size appears the day a product has it and disappears when none do.

/** Garment types in the order a parent works down a list. A type the store adds later goes at the end. */
export const TYPE_ORDER = ["Trousers & shorts", "Shirts", "Polo shirts", "Sweatshirts", "Knitwear", "Skirts & dresses", "Blazers", "PE kit", "Bags", "Accessories"];
export const typeId = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

/** Listings this site writes for itself (they are not store collections): every item without a crest, and bags with
    the other accessories. The store's own collections (boys, girls, pe-kit, bags, blazers, all) live in shopify.ts. */
const ACCESSORY_TYPES = new Set(["Bags", "Accessories"]);
export const SITE_LISTS: Record<string, { title: string; blurb: string; match: (p: Product) => boolean }> = {
  plain: { title: "Plain basics", blurb: "Uniform with no crest, for any school.", match: (p) => !p.logoItem },
  accessories: { title: "Accessories", blurb: "Book bags, backpacks and other accessories.", match: (p) => ACCESSORY_TYPES.has(p.productType) },
};

/** What a listing address holds: its title, the line under it and which products are on it. */
export function listing(handle: string) {
  const own = SITE_LISTS[handle];
  if (own) return { handle, ...own, store: false };
  const c = COLLECTIONS[handle] ?? COLLECTIONS.all;
  return { handle: COLLECTIONS[handle] ? handle : "all", title: c.title, blurb: c.blurb, match: c.match, store: true };
}

/** The menu's product categories, in the order of the brief: Boys, Girls, Plain basics, Accessories.
    (Schools comes first in the menu and is built from the schools, not from here.) */
export const CATEGORIES = [
  { id: "boys", label: "Boys", all: "All boys' uniform" },
  { id: "girls", label: "Girls", all: "All girls' uniform" },
  { id: "plain", label: "Plain basics", all: "All plain basics" },
  { id: "accessories", label: "Accessories", all: "All accessories" },
] as const;

/** A type's name inside a category, where the plain name would repeat the category ("Accessories" under Accessories). */
const subLabel = (cat: string, t: string) => (cat === "accessories" && t === "Accessories" ? "Other accessories" : t);

/** The garment types a category holds, with how many of each, in list order. Empty types are left out. */
export function subTypes(products: Product[], cat: string) {
  const list = products.filter(listing(cat).match);
  const types = [...TYPE_ORDER, ...[...new Set(list.map((p) => p.productType))].filter((t) => !TYPE_ORDER.includes(t)).sort()];
  return {
    n: list.length,
    types: types.map((t) => ({ t, label: subLabel(cat, t), id: typeId(t), n: list.filter((p) => p.productType === t).length })).filter((x) => x.n > 0),
  };
}
