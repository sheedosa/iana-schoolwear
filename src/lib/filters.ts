import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { sortSizes, type Product, type School } from "./shopify";
import { TYPE_ORDER, typeId } from "./catalog";

// Filters for a listing. Every filter is built from what the products on the page hold, so it grows with the data:
// a filter shows only when the page's own list has two or more values for it, and a value with nothing behind it is
// left out. The choice lives in the address (?type=blazers,shirts&size=7-8-yrs), so a filtered list can be shared,
// reloaded and returned to with Back. Several values in one filter widen it (or); different filters narrow (and).

export type Key = "school" | "type" | "for" | "size" | "price";
export const KEYS: Key[] = ["type", "size", "for", "school", "price"];
export const NAMES: Record<Key, string> = { type: "Item type", size: "Size", for: "Boys or girls", school: "School", price: "Price" };
export type Sort = "" | "price-asc" | "price-desc";
export const SORTS: { id: Sort; label: string }[] = [
  { id: "", label: "Garment type" },
  { id: "price-asc", label: "Lowest price" },
  { id: "price-desc", label: "Highest price" },
];

/** The last address a filter wrote, read by the phone sheet as it closes (it may close before the list has redrawn). */
export const written = { path: "", search: "" };

export const sizeId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Price bands, read from the item's own price (its lowest, where sizes differ). */
const BANDS = [
  { id: "under-10", label: "Under £10", test: (n: number) => n > 0 && n < 10 },
  { id: "10-20", label: "£10 to £20", test: (n: number) => n >= 10 && n < 20 },
  { id: "20-30", label: "£20 to £30", test: (n: number) => n >= 20 && n < 30 },
  { id: "30-50", label: "£30 to £50", test: (n: number) => n >= 30 && n < 50 },
  { id: "50-plus", label: "£50 and over", test: (n: number) => n >= 50 },
  { id: "in-store", label: "Price in store", test: (n: number) => n <= 0 },
];

/** Sizes are grouped the way they are written on the label. */
export function sizeGroup(s: string) {
  if (/yrs$/.test(s)) return "Ages";
  if (/^(\d?X?[SML]|XL|\dXL|Small|Medium|Large)$/i.test(s)) return "Letter sizes";
  if (/^\d+(\.\d+)?$/.test(s)) return "Number sizes";
  return "Other sizes";
}
export const SIZE_GROUPS = ["Ages", "Number sizes", "Letter sizes", "Other sizes"];

/** The values one product has for each filter. Unisex items count as both boys' and girls'. */
function valuesOf(p: Product, k: Key): string[] {
  switch (k) {
    case "type": return [typeId(p.productType)];
    case "school": return [p.logoItem && p.school ? p.school : "plain"];
    case "for": return p.gender === "Boys" ? ["boys"] : p.gender === "Girls" ? ["girls"] : ["boys", "girls"];
    case "size": return p.sizes.map(sizeId);
    case "price": return [BANDS.find((b) => b.test(p.priceMin))?.id ?? "in-store"];
  }
}

export type Option = { id: string; label: string; n: number; group?: string };
export type Facet = { key: Key; name: string; options: Option[]; chosen: string[] };
export type State = Record<Key, string[]>;

const read = (q: URLSearchParams): State =>
  Object.fromEntries(KEYS.map((k) => [k, (q.get(k) ?? "").split(",").map((v) => v.trim()).filter(Boolean)])) as State;

const pass = (p: Product, s: State, except?: Key) =>
  KEYS.every((k) => k === except || !s[k].length || valuesOf(p, k).some((v) => s[k].includes(v)));

/** Price order: items priced in the shop go last either way. */
const byPrice = (dir: 1 | -1) => (a: Product, b: Product) => {
  const pa = a.priceMin > 0 ? a.priceMin : null, pb = b.priceMin > 0 ? b.priceMin : null;
  if (pa === null || pb === null) return pa === pb ? 0 : pa === null ? 1 : -1;
  return (pa - pb) * dir || a.title.localeCompare(b.title);
};

/**
 * One listing's filters. `base` is everything the page lists; `hide` leaves out filters the page already is
 * (the Boys page has no "Boys or girls" filter; a school's page has no school filter).
 */
export function useFilters(base: Product[], { schools = [], hide = [] }: { schools?: School[]; hide?: Key[] } = {}) {
  const { search, pathname, hash, state: here } = useLocation();
  const sheetOpen = !!(here as { filterSheet?: boolean } | null)?.filterSheet;
  const navigate = useNavigate();
  const q = useMemo(() => new URLSearchParams(search), [search]);
  const state = useMemo(() => read(q), [q]);
  const rawSort = q.get("sort") ?? "";
  const sort: Sort = SORTS.some((x) => x.id === rawSort) ? (rawSort as Sort) : "";

  const facets = useMemo<Facet[]>(() => {
    const out: Facet[] = [];
    for (const k of KEYS) {
      if (hide.includes(k)) continue;
      // Shown only when the page's own list has two or more values for it.
      const all = new Set(base.flatMap((p) => valuesOf(p, k)));
      if (k === "for" && !base.some((p) => p.gender !== "Unisex")) continue; // every item is for both: nothing to choose
      if (all.size < 2) continue;
      // Counts honour the other filters, so a number is what you get if you tick it.
      const pool = base.filter((p) => pass(p, state, k));
      const count = (id: string) => pool.filter((p) => valuesOf(p, k).includes(id)).length;
      let options: Option[] = [];
      if (k === "type") {
        const types = [...TYPE_ORDER, ...[...new Set(base.map((p) => p.productType))].filter((t) => !TYPE_ORDER.includes(t)).sort()];
        options = types.filter((t) => all.has(typeId(t))).map((t) => ({ id: typeId(t), label: t, n: count(typeId(t)) }));
      } else if (k === "school") {
        options = schools.filter((s) => all.has(s.slug)).map((s) => ({ id: s.slug, label: s.name, n: count(s.slug) }));
        if (all.has("plain")) options.push({ id: "plain", label: "Plain, no crest", n: count("plain") });
      } else if (k === "for") {
        options = [{ id: "boys", label: "Boys", n: count("boys") }, { id: "girls", label: "Girls", n: count("girls") }];
      } else if (k === "size") {
        const labels = sortSizes([...new Set(base.flatMap((p) => p.sizes))]);
        options = labels.map((s) => ({ id: sizeId(s), label: s, n: count(sizeId(s)), group: sizeGroup(s) }));
        options.sort((a, b) => SIZE_GROUPS.indexOf(a.group!) - SIZE_GROUPS.indexOf(b.group!));
      } else if (k === "price") {
        options = BANDS.filter((b) => all.has(b.id)).map((b) => ({ id: b.id, label: b.label, n: count(b.id) }));
      }
      const chosen = state[k].filter((v) => options.some((o) => o.id === v));
      // A value with nothing behind it under the other filters is left out, unless it is ticked.
      options = options.filter((o) => o.n > 0 || chosen.includes(o.id));
      out.push({ key: k, name: NAMES[k], options, chosen });
    }
    return out;
  }, [base, state, schools, hide]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only filters the page shows can narrow it: a stray value in a shared link does nothing.
  const live = useMemo(() => {
    const s = Object.fromEntries(KEYS.map((k) => [k, [] as string[]])) as State;
    for (const f of facets) s[f.key] = f.chosen;
    return s;
  }, [facets]);
  const results = useMemo(() => {
    const list = base.filter((p) => pass(p, live));
    return sort ? [...list].sort(byPrice(sort === "price-asc" ? 1 : -1)) : list;
  }, [base, live, sort]);

  const applied = facets.flatMap((f) => f.chosen.map((id) => ({ key: f.key, id, label: f.options.find((o) => o.id === id)?.label ?? id })));

  /** Write a new address. `replace` keeps one history entry per listing; `keepScroll` tells ScrollManager to stay put. */
  const write = useCallback((next: URLSearchParams) => {
    // Commas stay readable in the address: ?type=blazers,shirts
    const s = [...next].map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v).replace(/%2C/g, ",")}`).join("&");
    written.path = pathname; written.search = s ? `?${s}` : "";
    // While the phone's filter sheet is open its history entry keeps saying so (see FilterSheet).
    navigate({ pathname, search: s ? `?${s}` : "", hash }, { replace: true, state: { keepScroll: true, ...(sheetOpen ? { filterSheet: true } : {}) } });
  }, [navigate, pathname, hash, sheetOpen]);

  const set = useCallback((k: Key, values: string[]) => {
    const next = new URLSearchParams(q);
    if (values.length) next.set(k, values.join(",")); else next.delete(k);
    write(next);
  }, [q, write]);
  const toggle = useCallback((k: Key, id: string) => {
    const cur = state[k];
    set(k, cur.includes(id) ? cur.filter((v) => v !== id) : [...cur, id]);
  }, [state, set]);
  const clear = useCallback(() => {
    const next = new URLSearchParams(q);
    KEYS.forEach((k) => next.delete(k));
    write(next);
  }, [q, write]);
  const setSort = useCallback((v: Sort) => {
    const next = new URLSearchParams(q);
    if (v) next.set("sort", v); else next.delete("sort");
    write(next);
  }, [q, write]);
  return { facets, results, applied, sort, set, toggle, clear, setSort, count: applied.length, total: base.length };
}

export type Filters = ReturnType<typeof useFilters>;
