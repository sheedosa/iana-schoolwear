import { Link } from "react-router-dom";
import { Seo } from "../components/Seo";
import { SchoolTable } from "../components/SchoolFinder";

/** An address no page answers, or a school or product that is not in the shop. */
export function NotFound() {
  return (
    <section className="wrap py-8 lg:py-10">
      <Seo title="Page not found" description="That page isn't here. Find your school's uniform instead." path="/schools" noindex />
      <h1>That page isn't here</h1>
      <p className="mt-2 text-mute">Pick your school below, or go to the <Link to="/collections/plain" className="link">plain basics</Link>.</p>
      <div className="mt-6 max-w-[760px]"><SchoolTable /></div>
    </section>
  );
}
