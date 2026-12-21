import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SITE } from "../data/site";
import { ProductRows } from "../components/ProductRow";
import { FilterTools, NoMatch } from "../components/Filters";
import { storefront, type Product } from "../lib/shopify";
import { Seo, breadcrumbs, fit } from "../components/Seo";
import { boot } from "../lib/preload";
import { listing, SITE_LISTS, TYPE_ORDER, typeId } from "../lib/catalog";
import { COLLECTIONS } from "../lib/shopify";
import { NotFound } from "./NotFound";
import { useFilters, type Key } from "../lib/filters";
import { useSchools } from "../lib/school";

export { TYPE_ORDER, typeId };

const BOTH_HIDE: Key[] = [];
const NO_GENDER: Key[] = ["for"];

export function Collection() {
  const { handle: raw = "all" } = useParams();
  const c = listing(raw);
  const { schools } = useSchools();
  // Start from the products fetched before React began, so the list is on the page in the first render.
  const [products, setProducts] = useState<Product[]>(() => boot.products.filter(c.match));
  const [loaded, setLoaded] = useState(() => boot.products.length > 0);

  useEffect(() => {
    storefront.products().then((ps) => { setProducts(ps.filter(c.match)); setLoaded(true); }).catch(() => setLoaded(true));
  }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps

  // The Boys and Girls pages already are one side of "Boys or girls".
  const f = useFilters(products, { schools, hide: c.handle === "boys" || c.handle === "girls" ? NO_GENDER : BOTH_HIDE });

  // Grouped by garment type (the default order); inside a group, plain items first, then crested ones.
  const groups = useMemo(() => {
    const list = f.results;
    const types = [...TYPE_ORDER, ...Array.from(new Set(list.map((p) => p.productType))).filter((t) => !TYPE_ORDER.includes(t)).sort()];
    return types.map((t) => ({ t, items: list.filter((p) => p.productType === t).sort((a, b) => Number(a.logoItem) - Number(b.logoItem)) })).filter((g) => g.items.length);
  }, [f.results]);

  // An address that is neither a store collection nor one of this site's own lists gets the not-found page.
  if (!SITE_LISTS[raw] && !COLLECTIONS[raw]) return <NotFound />;

  const path = `/collections/${c.handle}`;
  return (
    <section className="wrap py-8 lg:py-10"><div className="max-w-[760px]">
      <Seo title={c.handle === "plain" ? "Plain school uniform basics" : `${c.title} school uniform`} description={fit(c.blurb, "Plain and embroidered school uniform from I&A, 84 Mitcham Road, Tooting.", `Free delivery from £${SITE.delivery.freeOver}.`, "Pay in 3 with Klarna.")} path={path} jsonLd={breadcrumbs([{ name: "Home", path: "/" }, { name: c.title, path }])} />
      <h1>{c.title}</h1>
      <p className="mt-2 text-mute">
        {/* The store collections' blurbs are written for search results only; the page says what to do. */}
        {c.handle === "plain" ? <>{c.blurb} Looking for the crest? <Link to="/schools" className="link">Choose your school</Link>.</> : <>Press Add on a line to set sizes and quantities.</>}
      </p>

      {loaded && products.length > 0 && <FilterTools f={f} />}

      {f.sort ? (
        <div className="mt-4"><ProductRows products={f.results} showSchool /></div>
      ) : (
        <div className={`mt-4 space-y-10 ${f.results.length >= 50 ? "long-list" : ""}`}>
          {groups.map((g) => (
            <section key={g.t} id={typeId(g.t)} aria-labelledby={`${typeId(g.t)}-h`}>
              <div className="group-head">
                <h2 id={`${typeId(g.t)}-h`}>{g.t}</h2>
                <span className="num text-mute">{g.items.length} {g.items.length === 1 ? "item" : "items"}</span>
              </div>
              <div className="[&>.sheet]:border-t-0"><ProductRows products={g.items} showSchool /></div>
            </section>
          ))}
        </div>
      )}

      {loaded && products.length > 0 && f.results.length === 0 && <NoMatch f={f} />}
      {loaded && products.length === 0 && (
        <div className="measure mt-6">
          <p className="font-semibold">Nothing in this list is online yet.</p>
          <p className="mt-1 text-mute">It may be on the shelf in Tooting. Call <a href={`tel:${SITE.phoneIntl}`} className="link">{SITE.phone}</a>, or <Link to="/schools" className="link">choose your school</Link>.</p>
        </div>
      )}
      {c.handle !== "plain" && loaded && f.results.some((p) => p.logoItem) && (
        <p className="mt-8 text-mute">Crested items are listed with their school's name. For one school's whole list, <Link to="/schools" className="link">choose your school</Link>.</p>
      )}
    </div></section>
  );
}
