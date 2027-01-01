import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProductRows, Thumb, garmentName } from "../components/ProductRow";
import { SchoolMark } from "../components/SchoolFinder";
import { useCart } from "../lib/cart";
import { useSchools } from "../lib/school";
import { formatPrice, inStoreOnly, sortSizes, storefront, StorefrontError, type Product, type School } from "../lib/shopify";
import { Seo, breadcrumbs, fit } from "../components/Seo";
import { SITE } from "../data/site";
import { boot, bootProducts } from "../lib/preload";
import { firstPhoto } from "../lib/photo-rules";
import { FilterTools, NoMatch } from "../components/Filters";
import { NotFound } from "./NotFound";
import { useFilters, type Key } from "../lib/filters";
import { Crumbs } from "../components/PageHead";
import { TypeChips } from "../components/Chips";
import { TYPE_ORDER, typeId } from "../lib/catalog";
import { allWord as allOf, kitOf, pricedBySize, useKitProgress } from "../lib/kit";
import { KitProgress } from "../components/Kit";
import { TrustStrip } from "../components/Trust";
import { Icon } from "../components/Glyph";
import { VLink } from "../components/VLink";

const NO_SCHOOL: Key[] = ["school"]; // a school's page is already one school

export { sortSizes };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Plain basics that go with a school: pick by the garment types the school's list leaves to parents.
const BASIC_TYPES = ["Trousers & shorts", "Shirts", "Skirts & dresses", "Knitwear", "Blazers", "PE kit"];
function pickBasics(all: Product[], slug: string): Product[] {
  const plain = all.filter((p) => !p.logoItem && firstPhoto(p) && p.available);
  const seed = [...slug].reduce((a, c) => a + c.charCodeAt(0), 0);
  const out: Product[] = [];
  for (const t of BASIC_TYPES) {
    const ofType = plain.filter((p) => p.productType === t);
    if (ofType.length) out.push(ofType[seed % ofType.length]);
    if (out.length === 4) break;
  }
  return out;
}

export function SchoolPage() {
  const { slug = "" } = useParams();
  // Start from what was fetched before React began, so the page is whole in its first render.
  const [school, setSchool] = useState<School | undefined>(() => boot.schools.find((s) => s.slug === slug));
  const [products, setProducts] = useState<Product[]>(() => bootProducts({ school: slug }));
  const [plain, setPlain] = useState<Product[]>(() => pickBasics(boot.products, slug));
  const [size, setSize] = useState("");
  const { add } = useCart();
  const { choose } = useSchools();
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [nudge, setNudge] = useState<"" | "size" | "tick">("");
  const [kind, setKind] = useState(""); // the quick chip pressed: one garment type of the crested list, or all of it
  const [off, setOff] = useState<string[]>([]); // essentials the parent has unticked (already has one at home)
  const kitBtn = useRef<HTMLButtonElement>(null);
  const [away, setAway] = useState(false); // the kit's own button has scrolled off the top of the screen

  useEffect(() => {
    setSize(""); setErr(null); setNudge(""); setKind(""); setOff([]);
    storefront.school(slug).then((s) => { setSchool(s); if (s) choose(s.slug); }); // opening a school's page chooses it
    storefront.products({ school: slug }).then(setProducts).catch(() => {});
    storefront.products().then((ps) => setPlain(pickBasics(ps, slug))).catch(() => {});
  }, [slug, choose]);

  // The kit: priced, photographed crested garments, and only sizes every one of them comes in (lib/kit.ts, the
  // v11 bundle logic unchanged). Each can be unticked; the total and the button follow the ticks.
  const { bundle, sizes, show: showBundle } = useMemo(() => kitOf(products), [products]);
  const { have, done } = useKitProgress(bundle);
  const ticked = bundle.filter((p) => !off.includes(p.handle));
  const kitTotal = ticked.reduce((a, p) => a + p.priceMin, 0);
  // The data holds a lowest and a highest price for an item priced by size, not a price per size: say "from".
  const kitFrom = ticked.some(pricedBySize) ? "from " : "";

  const addKit = async () => {
    setAdding(true); setErr(null);
    try { for (const p of ticked) await add(p.handle, p.sizes.length ? size : null); }
    catch (e) { setErr(e instanceof StorefrontError ? e.message : "Couldn't add those to your basket. Please try again."); }
    finally { setAdding(false); }
  };

  const needSize = sizes.length > 0 && ticked.some((p) => p.sizes.length) && !size;
  const allWord = allOf(bundle.length);
  const pick = ticked.length === bundle.length ? allWord : String(ticked.length);
  const calm = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const addOrAsk = () => {
    if (!ticked.length) {
      setNudge("tick");
      const el = document.getElementById("kit-checks");
      el?.scrollIntoView({ behavior: calm(), block: "center" });
      el?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
      return;
    }
    if (needSize) {
      setNudge("size");
      const el = document.getElementById("bundle-size");
      el?.scrollIntoView({ behavior: calm(), block: "center" });
      el?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
      return;
    }
    void addKit();
  };

  // Phones: once the kit's own button has gone off the top of the screen, its total and button show in a bar above
  // the tab bar. Above the kit, or while the button is in view, there is no bar.
  useEffect(() => {
    const el = kitBtn.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [showBundle, slug]);

  // The crested list can be filtered like any listing (item type, size, boys or girls, price) and sorted by price.
  const f = useFilters(products, { hide: NO_SCHOOL });
  // Quick chips: the garment types on this school's crested list, one tap each. A long list (more than 12 lines)
  // has the full filters, and the chips drive its item type filter; a short one is narrowed here on the page.
  const chips = useMemo(() => {
    const types = [...TYPE_ORDER, ...[...new Set(products.map((p) => p.productType))].filter((t) => !TYPE_ORDER.includes(t)).sort()];
    return types.map((t) => ({ id: typeId(t), label: t, n: products.filter((p) => p.productType === t).length })).filter((c) => c.n > 0);
  }, [products]);
  const typeFacet = f.facets.find((x) => x.key === "type");
  const chosenKinds = typeFacet ? typeFacet.chosen : kind ? [kind] : [];
  const crested = typeFacet || !kind ? f.results : f.results.filter((p) => typeId(p.productType) === kind);
  const kindName = chips.filter((c) => chosenKinds.includes(c.id)).map((c) => c.label).join(", ");

  // A school that is not in the list (an old or mistyped link) gets the not-found page, not an endless "Loading".
  if (!school) return boot.schools.length ? <NotFound /> : <div className="wrap py-16 text-mute">Loading school…</div>;
  const crumbs = breadcrumbs([{ name: "Home", path: "/" }, { name: "Schools", path: "/schools" }, { name: school.short, path: `/schools/${school.slug}` }]);
  const photo = products.map(firstPhoto).find(Boolean);

  if (inStoreOnly(school)) return <InStoreSchool school={school} products={products} plain={plain} crumbs={crumbs} />;

  return (
    <>
      <Seo title={`${school.name} uniform`} description={fit(`${school.name} uniform: ${plural(products.length, "item")} with the ${school.short} crest online, plus the plain basics that go with them.`, "Embroidered by I&A in Tooting.", "Pay in 3 with Klarna.")} path={`/schools/${school.slug}`} image={photo ? `/img/og/s/${school.slug}.jpg` : undefined} imageAlt={photo ? `${school.name} uniform: a crested garment beside the I&A Schoolwear lockup` : undefined} jsonLd={crumbs} />
      <SchoolTitle school={school}>{school.area}. {plural(products.length, "item")} with the {school.short} crest online.</SchoolTitle>

      <div className="wrap sgrid">
        {/* The kit comes first on a phone and stands beside the list on a wide screen: tick, one size, one total. */}
        {showBundle && (
          <section id="kit" aria-labelledby="bundle-h" className="kit on-tint">
            <div className="kit-head"><h2 id="bundle-h">The essentials</h2></div>
            <KitProgress done={done} total={bundle.length} />
            {sizes.length > 0 && (
              <fieldset className="kit-sizes" id="bundle-size">
                <legend>
                  <span aria-live="polite">{size ? `Size ${size}, for ${allWord}` : `One size for ${allWord}`}</span>
                  <Link to="/size-guide" className="link tap font-normal">Size guide</Link>
                </legend>
                <div className="keys" data-nudge={nudge === "size"}>
                  {sizes.map((s) => (
                    <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setErr(null); setNudge(""); }} className="key">{s}</button>
                  ))}
                </div>
              </fieldset>
            )}
            <ul className="kchecks" id="kit-checks" aria-label={`${school.short} essentials`}>
              {bundle.map((p) => {
                const on = !off.includes(p.handle);
                return (
                  <li key={p.handle}>
                    <label className="kcheck">
                      <input type="checkbox" checked={on} onChange={() => { setOff(on ? [...off, p.handle] : off.filter((h) => h !== p.handle)); setNudge(""); }} />
                      <span className="box" aria-hidden><Icon name="tick" size={20} /></span>
                      <Thumb p={p} small />
                      <span className="min-w-0">
                        <span className="kcheck-name">{garmentName(p, school)}</span>
                        <span className="kcheck-state" data-in={have.has(p.handle)}>{have.has(p.handle) ? "In your basket" : p.productType}</span>
                      </span>
                      <span className="price">{pricedBySize(p) ? "from " : ""}{formatPrice(p.priceMin)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="kit-foot">
              <p className="ktotal"><span>Essentials total</span><span className="num">{kitFrom}{formatPrice(kitTotal)}</span></p>
              {nudge === "size" && needSize && <p role="alert" className="msg">Choose the size first, then add.</p>}
              {nudge === "tick" && !ticked.length && <p role="alert" className="msg">Tick at least one item, then add.</p>}
              <button ref={kitBtn} type="button" disabled={adding} onClick={addOrAsk} className="btn btn-buy">{adding ? "Adding…" : ticked.length ? `Add ${pick} to basket, ${kitFrom}${formatPrice(kitTotal)}` : "Add to basket"}</button>
              {err && <p role="alert" className="msg">{err} Call <a href={`tel:${SITE.phoneIntl}`} className="link">{SITE.phone}</a> if it keeps happening.</p>}
              <p className="t-small text-mute">{kitFrom ? "Prices vary by size. The price for your size is confirmed at checkout. " : ""}Not sure of the size? Bring your child to the shop and we measure them: no appointment needed.</p>
            </div>
          </section>
        )}

        <div className="slist space-y-10">
          {/* Every crested item as a row with its own Add. */}
          {products.length > 0 && (
            <section aria-labelledby="list-h">
              <h2 id="list-h">{school.short} uniform with the crest</h2>
              {chips.length > 1 && (
                <div className="mt-3">
                  <TypeChips chips={chips} chosen={chosenKinds} total={products.length} label={`${school.short} garment types`}
                    onAll={() => (typeFacet ? f.set("type", []) : setKind(""))}
                    onToggle={(id) => (typeFacet ? f.toggle("type", id) : setKind(kind === id ? "" : id))} />
                </div>
              )}
              <FilterTools f={f} idPrefix="crest" />
              {!f.tools && <p className="count-line num mt-3" aria-live="polite" aria-atomic="true">{kind ? `${plural(crested.length, "item")}: ${kindName}` : plural(products.length, "item")}</p>}
              <div className="mt-2"><ProductRows key={chosenKinds.join()} products={crested} school={school} /></div>
              {crested.length === 0 && <NoMatch f={f} />}
              <p className="measure mt-4 text-mute">The school's uniform leaflet shows which items are compulsory. Not sure? Call <a href={`tel:${SITE.phoneIntl}`} className="link tap-pad whitespace-nowrap">{SITE.phone}</a> and we'll tell you.</p>
            </section>
          )}
          <Basics plain={plain} />
        </div>
      </div>
      <TrustStrip top />

      {showBundle && away && (
        <div className="sticky-total" data-kit="true">
          <p><span className="t-small">Essentials total</span><span className="num">{kitFrom}{formatPrice(kitTotal)}</span></p>
          <button type="button" disabled={adding} onClick={addOrAsk} className="btn btn-buy">{adding ? "Adding…" : needSize ? "Choose a size" : `Add ${pick} to basket`}</button>
        </div>
      )}
    </>
  );
}

function SchoolTitle({ school, children }: { school: School; children: React.ReactNode }) {
  return (
    <div className="wrap">
      <Crumbs crumbs={[{ to: "/schools", label: "Schools" }, { label: school.short }]} />
      <div className="shead">
        <SchoolMark school={school} size="mark-xl" shared eager />
        <div className="min-w-0">
          <h1>{school.name}</h1>
          <p className="mt-1">{children} <VLink to="/schools" className="link">Change school</VLink></p>
        </div>
      </div>
    </div>
  );
}

function Basics({ plain }: { plain: Product[] }) {
  if (!plain.length) return null;
  return (
    <section aria-labelledby="basics-h">
      <div className="section-h"><h2 id="basics-h">Plain items to go with it</h2><Link to="/collections/plain" className="more">All plain basics</Link></div>
      <div className="mt-2"><ProductRows products={plain} /></div>
    </section>
  );
}

function InStoreSchool({ school, products, plain, crumbs }: { school: School; products: Product[]; plain: Product[]; crumbs: Record<string, unknown> }) {
  return (
    <>
      <Seo title={`${school.name} uniform, in store`} description={fit(`${school.name} uniform is in store at I&A, 84 Mitcham Road, Tooting.`, `Open ${SITE.hours}.`, `Call ${SITE.phone}.`, "Bring your child and we measure them.")} path={`/schools/${school.slug}`} jsonLd={crumbs} />
      <SchoolTitle school={school}>{school.area}. In store only.</SchoolTitle>
      <div className="wrap sgrid">
        <div className="slist space-y-10">
          <section aria-labelledby="visit-h">
            <h2 id="visit-h">Buy {school.short} uniform in the shop</h2>
            <p className="measure mt-2 text-mute">{school.short} uniform is sold in the shop on Mitcham Road and not online yet. Come in, or call and we check your sizes. Bring your child and we measure them.</p>
            <dl className="facts mt-4">
              <div><dt>Address</dt><dd>{SITE.address.street}, {SITE.address.area}, {SITE.address.city} {SITE.address.postcode}</dd></div>
              <div><dt>Hours</dt><dd>{SITE.hours}</dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${SITE.phoneIntl}`} className="link tap-pad">{SITE.phone}</a></dd></div>
            </dl>
          </section>
          {products.length > 0 && (
            <section aria-labelledby="online-h">
              <div className="section-h"><h2 id="online-h">Online now</h2><span className="group-n">{plural(products.length, "item")}</span></div>
              <div className="mt-2"><ProductRows products={products} school={school} /></div>
            </section>
          )}
          <Basics plain={plain} />
        </div>
      </div>
      <TrustStrip top />
    </>
  );
}
