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

/** A list this short fits on one screen: filters and a sort over it would be tools with nothing to do
    (Baymard: keep the filter count low; measured, a school's crested list is 3 to 12 lines). */
export const MIN_ROWS = 12;

// Sizes, folded for the filter. The store writes the same size many ways ("3–4 yrs", "3 yrs", "4–6 yrs"; "S" and
// "Small"; "36 (XS)"), which gave 89 values in one filter. Here an age band counts for every age inside it, so the
// filter offers single ages ("Age 7" finds 6–7, 7–8 and 7–11); letter sizes are one set whichever way they are
// written; a number size stays as written. The product keeps its own labels everywhere else.
const LETTER_WORDS: Record<string, string> = { "x-small": "xs", xsmall: "xs", small: "s", medium: "m", large: "l", "x-large": "xl" };
const LETTER_ORDER = ["xs", "s", "m", "l", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl"];
export function sizeTokens(label: string): string[] {
  const s = label.trim();
  const band = /^(\d{1,2})\s*[–-]\s*(\d{1,2})\s*yrs$/.exec(s);
  if (band) { const a = Number(band[1]), b = Number(band[2]); return a <= b && b - a < 12 ? Array.from({ length: b - a + 1 }, (_, i) => `age-${a + i}`) : [sizeId(s)]; }
  const age = /^(\d{1,2})\s*yrs$/.exec(s);
  if (age) return [`age-${Number(age[1])}`];
  const both = /^(\d+(?:\.\d+)?)\s*\(([^)]+)\)$/.exec(s); // "36 (XS)": the chest size and the letter
  if (both) return [both[1], ...sizeTokens(both[2])];
  const low = s.toLowerCase();
  if (LETTER_WORDS[low]) return [LETTER_WORDS[low]];
  if (LETTER_ORDER.includes(low)) return [low];
  if (/^\d+(\.\d+)?$/.test(s)) return [s];
  return [sizeId(s)];
}
const tokenGroup = (t: string) => (t.startsWith("age-") ? "Ages" : LETTER_ORDER.includes(t) ? "Letter sizes" : /^\d+(\.\d+)?$/.test(t) ? "Number sizes" : "Other sizes");
const tokenLabel = (t: string, written: Map<string, string>) => (t.startsWith("age-") ? `Age ${t.slice(4)}` : LETTER_ORDER.includes(t) ? t.toUpperCase() : written.get(t) ?? t);
const tokenOrder = (t: string) => (t.startsWith("age-") ? Number(t.slice(4)) : LETTER_ORDER.includes(t) ? LETTER_ORDER.indexOf(t) : Number(t) || 0);
/** A size value from an older link ("7-8-yrs") in today's terms. */
const fromOldSize = (v: string): string[] => {
  const band = /^(\d{1,2})-(\d{1,2})-yrs$/.exec(v);
  if (band) return sizeTokens(`${band[1]}–${band[2]} yrs`);
  const age = /^(\d{1,2})-yrs$/.exec(v);
  return age ? [`age-${Number(age[1])}`] : [v];
};

/** Price bands, read from the item's own price (its lowest, where sizes differ). */
const BANDS = [
  { id: "under-10", label: "Under £10", test: (n: number) => n > 0 && n < 10 },
  { id: "10-20", label: "£10 to £20", test: (n: number) => n >= 10 && n < 20 },
  { id: "20-30", label: "£20 to £30", test: (n: number) => n >= 20 && n < 30 },
  { id: "30-50", label: "£30 to £50", test: (n: number) => n >= 30 && n < 50 },
  { id: "50-plus", label: "£50 and over", test: (n: number) => n >= 50 },
  { id: "in-store", label: "Price in store", test: (n: number) => n <= 0 },
];

/** The groups a size filter is set out in. */
export const SIZE_GROUPS = ["Ages", "Number sizes", "Letter sizes", "Other sizes"];

/** The values one product has for each filter. Unisex items count as both boys' and girls'. */
function valuesOf(p: Product, k: Key): string[] {
  switch (k) {
    case "type": return [typeId(p.productType)];
    case "school": return [p.logoItem && p.school ? p.school : "plain"];
    case "for": return p.gender === "Boys" ? ["boys"] : p.gender === "Girls" ? ["girls"] : ["boys", "girls"];
    case "size": return [...new Set(p.sizes.flatMap(sizeTokens))];
    case "price": return [BANDS.find((b) => b.test(p.priceMin))?.id ?? "in-store"];
  }
}

export type Option = { id: string; label: string; n: number; group?: string };
export type Facet = { key: Key; name: string; options: Option[]; chosen: string[] };
export type State = Record<Key, string[]>;

const read = (q: URLSearchParams): State =>
  Object.fromEntries(KEYS.map((k) => {
    const values = (q.get(k) ?? "").split(",").map((v) => v.trim()).filter(Boolean);
    return [k, k === "size" ? [...new Set(values.flatMap(fromOldSize))] : values];
  })) as State;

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
  const tools = base.length > MIN_ROWS; // a short list gets no filters and no sort
  const sort: Sort = tools && SORTS.some((x) => x.id === rawSort) ? (rawSort as Sort) : "";

  // Size is offered once the list is one item type (the page's own, or the one ticked under Item type), or when
  // every size on it is an age: only then do the sizes belong to one run. A collar 14, a chest 24 and a waist 24
  // in one list of "number sizes" tell a parent nothing.
  const sizeReady = useMemo(() => {
    const inType = base.filter((p) => !state.type.length || state.type.includes(typeId(p.productType)));
    if (new Set(inType.map((p) => p.productType)).size <= 1) return true;
    return base.every((p) => p.sizes.every((s) => sizeTokens(s).every((t) => t.startsWith("age-"))));
  }, [base, state.type]);
  const sizeWaits = tools && !hide.includes("size") && !sizeReady && base.some((p) => p.sizes.length > 1);

  const facets = useMemo<Facet[]>(() => {
    const out: Facet[] = [];
    if (!tools) return out;
    for (const k of KEYS) {
      if (hide.includes(k)) continue;
      if (k === "size" && !sizeReady) continue;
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
        // Only the sizes of the item type in view, each folded to its token.
        const inType = base.filter((p) => !state.type.length || state.type.includes(typeId(p.productType)));
        const written = new Map<string, string>();
        for (const s of sortSizes([...new Set(inType.flatMap((p) => p.sizes))])) for (const t of sizeTokens(s)) if (!written.has(t)) written.set(t, s);
        options = [...written.keys()].map((t) => ({ id: t, label: tokenLabel(t, written), n: count(t), group: tokenGroup(t) }));
        options.sort((a, b) => SIZE_GROUPS.indexOf(a.group!) - SIZE_GROUPS.indexOf(b.group!) || tokenOrder(a.id) - tokenOrder(b.id));
      } else if (k === "price") {
        options = BANDS.filter((b) => all.has(b.id)).map((b) => ({ id: b.id, label: b.label, n: count(b.id) }));
      }
      const chosen = state[k].filter((v) => options.some((o) => o.id === v));
      // A value with nothing behind it under the other filters is left out, unless it is ticked.
      options = options.filter((o) => o.n > 0 || chosen.includes(o.id));
      out.push({ key: k, name: NAMES[k], options, chosen });
    }
    return out;
  }, [base, state, schools, hide, tools, sizeReady]); // eslint-disable-line react-hooks/exhaustive-deps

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
  return { facets, results, applied, sort, set, toggle, clear, setSort, count: applied.length, total: base.length, tools, sizeWaits };
}

export type Filters = ReturnType<typeof useFilters>;
