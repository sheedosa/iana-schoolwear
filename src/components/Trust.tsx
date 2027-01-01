import { Link } from "react-router-dom";
import { SITE, money } from "../data/site";
import { Icon } from "./Glyph";

/** The shop's facts in one strip: hours, address, delivery, returns. Every figure is read from SITE. It stands
    straight after the school picker on Home (the owner's third priority on a phone; NN/g: say costs and who you
    are up front) and above the footer of a school's page. */
export function TrustStrip({ top = false }: { top?: boolean }) {
  const d = SITE.delivery;
  // "Monday to Sunday, 9am to 6pm": the days and the times, as SITE writes them.
  const cut = SITE.hours.indexOf(", ");
  const days = cut < 0 ? "" : SITE.hours.slice(0, cut), times = cut < 0 ? SITE.hours : SITE.hours.slice(cut + 2);
  return (
    <section className="trust" data-top={top} aria-label="The shop, delivery and returns">
      <ul className="wrap trust-grid">
        <li className="fact"><Icon name="clock" /><p><strong>Open {times}</strong>{days && <span>{days}</span>}</p></li>
        <li className="fact"><Icon name="pin" /><p><strong>{SITE.address.street}</strong><span>{SITE.address.area}, {SITE.address.city} {SITE.address.postcode}</span></p></li>
        <li className="fact"><Icon name="van" /><p><strong className="num">Delivery {money(d.standard.price)}</strong><span className="num">{d.standard.time[0].toUpperCase() + d.standard.time.slice(1)}. Free from £{d.freeOver}. <Link to="/delivery" className="link">Delivery and returns</Link></span></p></li>
        <li className="fact"><Icon name="back" /><p><strong className="num">{SITE.returns.days}-day returns</strong><span>Embroidered items: a different size only.</span></p></li>
      </ul>
    </section>
  );
}
