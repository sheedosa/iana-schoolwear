import { Link } from "react-router-dom";
import { storefront } from "../lib/shopify";
import { SITE } from "../data/site";

const links = [
  { to: "/schools", label: "Schools" },
  { to: "/collections/all", label: "All uniform" },
  { to: "/size-guide", label: "Size guide" },
  { to: "/delivery", label: "Delivery and returns" },
  { to: "/about", label: "About the shop" },
  { to: "/about#schools", label: "For schools" },
];

/** White, one blue rule, three short blocks: where the shop is, where else to go, who trades. It pads itself so its
    last line clears the phone's tab bar. */
export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <address>
          <span className="name mr-1.5">I&A Schoolwear</span> {SITE.address.street}, {SITE.address.area}, {SITE.address.city} {SITE.address.postcode}. {SITE.hours}. <a href={`tel:${SITE.phoneIntl}`} className="link tap-pad whitespace-nowrap font-semibold">{SITE.phone}</a>
        </address>
        <nav aria-label="Footer" className="foot-links">
          {links.map((l) => <Link key={l.to} to={l.to} className="link tap">{l.label}</Link>)}
          <a href={SITE.social.instagram} className="link tap" rel="noopener">Instagram</a>
          <a href={SITE.social.facebook} className="link tap" rel="noopener">Facebook</a>
        </nav>
        <p className="t-small max-w-[47.5rem] text-mute">
          © {new Date().getFullYear()} {SITE.legalName}. Company no. {SITE.companyNumber}. Product photos are our own and our suppliers'. {storefront.mode === "demo" ? "Preview catalogue" : "Powered by Shopify"}.
        </p>
      </div>
    </footer>
  );
}
