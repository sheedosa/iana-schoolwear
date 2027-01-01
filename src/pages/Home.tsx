import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SchoolTable } from "../components/SchoolFinder";
import { formatPrice, storefront, type Product } from "../lib/shopify";
import { Seo } from "../components/Seo";
import { SITE } from "../data/site";
import { TYPE_ORDER, typeId } from "../lib/catalog";
import { boot } from "../lib/preload";
import { Glyph, glyphFor } from "../components/Glyph";
import { SchoolCard } from "../components/Kit";
import { TrustStrip } from "../components/Trust";
import { useSchools } from "../lib/school";
import { allWord, countWord, pricedBySize, useSchoolKit } from "../lib/kit";
import { Thumb, garmentName } from "../components/ProductRow";
import { SCENE } from "../lib/scene";
import { asset } from "../lib/shopify";

const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

export function Home() {
  const [products, setProducts] = useState<Product[]>(() => boot.products);
  useEffect(() => { storefront.products().then(setProducts).catch(() => {}); }, []);
  const { chosen } = useSchools();
  // A remembered school that is no longer in the list: give back the room index.html held for its card.
  useEffect(() => { if (!chosen) document.documentElement.removeAttribute("data-school"); }, [chosen]);
  // Item types are read from the products, so a type the store adds gets its tile and an empty one gets none.
  const types = [...TYPE_ORDER, ...[...new Set(products.map((p) => p.productType))].filter((t) => !TYPE_ORDER.includes(t)).sort()]
    .map((t) => ({ t, n: products.filter((p) => p.productType === t).length })).filter((x) => x.n > 0);

  return (
    <>
      <Seo title="School uniform for south London schools" description="Embroidered school uniform, PE kit and bags for Heathbrook, Fircroft, Allen Edwards, St Anne's and more, plus plain basics. Family-run in Tooting since 1993." path="/" jsonLd={{ "@context": "https://schema.org", "@type": "WebSite", url: SITE.url, name: SITE.name, potentialAction: { "@type": "SearchAction", target: `${SITE.url}/schools?q={search_term_string}`, "query-input": "required name=search_term_string" } }} />

      {/* The school picker is the hero: the schools as tiles, and the school remembered on this device on a card
          with its kit progress. The search field is in the bar above, as on every page. */}
      <section className="hero" aria-labelledby="schools-h">
        <div className="wrap hero-grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <div className="min-w-0">
            <h1 id="schools-h">Pick your school</h1>
            <p className="lede measure mt-2">Its uniform list opens with sizes and prices, ready to tick off.</p>
            <div className="saved-slot lg:max-w-[26rem]">{chosen && <SchoolCard school={chosen} className="saved" yellow />}</div>
          </div>
          <div className="min-w-0">
            <h2 className="h3 mb-2.5" id="all-schools-h">All schools</h2>
            <SchoolTable />
          </div>
        </div>
      </section>

      <TrustStrip />

      <section className="wrap band" aria-labelledby="items-h">
        <h2 id="items-h">Shop by item</h2>
        <p className="sub">Plain and crested together. Filter by school or size on the next page.</p>
        <ul className="tiles">
          {types.map(({ t, n }) => (
            <li key={t}>
              <Link to={`/collections/all?type=${typeId(t)}`} className="tile">
                <Glyph name={glyphFor(t)} />
                <span className="name">{t}</span>
                <span className="t-small num">{items(n)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="band band-tint" aria-labelledby="starter-h">
        <div className="wrap kit-scene" data-scene={!!SCENE}>
          <StarterKit />
          {/* The one scene picture. It is drawn only when the shop's own photograph is in public/img/scene. */}
          {SCENE && <figure className="scene"><img src={asset(SCENE.src)} alt={SCENE.alt} width={SCENE.width} height={SCENE.height} loading="lazy" decoding="async" /></figure>}
        </div>
      </section>
    </>
  );
}

/** The starter kit of the school chosen on this device: its essentials with one total, and the way to the page
    where the size is chosen. With no school chosen, or a school without a kit, it says how the kit works. */
function StarterKit() {
  const { chosen } = useSchools();
  const kit = useSchoolKit(chosen);
  if (!chosen || !kit.show) {
    return (
      <div className="starter">
        <h2 id="starter-h">A starter kit for your school</h2>
        <p className="sub">{chosen ? `${chosen.short} has no starter kit online yet. Its list has each item with its sizes.` : "Pick your school. Where its crested essentials are online, they come as one list: choose one size, see one total, add them together."}</p>
        <Link to={chosen ? `/schools/${chosen.slug}` : "/schools"} className="btn btn-blue mt-4">{chosen ? `Open the ${chosen.short} list` : "Pick your school"}</Link>
      </div>
    );
  }
  const n = kit.bundle.length;
  const from = kit.bundle.some(pricedBySize) ? "from " : "";
  return (
    <div className="starter" data-kit="true">
      <div className="min-w-0">
        <h2 id="starter-h">{chosen.short} starter kit</h2>
        <p className="sub">The {countWord(n)} crested essentials. {kit.sizes.length ? `Choose one size for ${allWord(n)}, then add them together.` : "Add them together."}</p>
        <p className="ktotal mt-4 max-lg:hidden"><span>Essentials total</span><span className="num">{from}{formatPrice(kit.bundle.reduce((a, p) => a + p.priceMin, 0))}</span></p>
        <Link to={`/schools/${chosen.slug}#kit`} className="btn btn-blue max-lg:hidden">Choose a size</Link>
      </div>
      <div className="min-w-0">
        <ul className="klist">
          {kit.bundle.map((p) => (
            <li key={p.handle} className="krow">
              <Thumb p={p} small />
              <p className="min-w-0"><span className="krow-name block">{garmentName(p, chosen)}</span><span className="t-small block text-mute">{p.productType}</span></p>
              <span className="price">{pricedBySize(p) ? "from " : ""}{formatPrice(p.priceMin)}</span>
            </li>
          ))}
        </ul>
        <p className="ktotal lg:hidden"><span>Essentials total</span><span className="num">{from}{formatPrice(kit.bundle.reduce((a, p) => a + p.priceMin, 0))}</span></p>
        <Link to={`/schools/${chosen.slug}#kit`} className="btn btn-blue lg:hidden">Choose a size</Link>
      </div>
    </div>
  );
}
