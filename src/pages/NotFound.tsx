import { Link } from "react-router-dom";
import { Seo } from "../components/Seo";
import { SchoolTable } from "../components/SchoolFinder";
import { PageHead } from "../components/PageHead";

/** An address no page answers, or a school or product that is not in the shop. */
export function NotFound() {
  return (
    <>
      <Seo title="Page not found" description="That page isn't here. Find your school's uniform instead." path="/schools" noindex />
      <PageHead title="That page isn't here">Pick your school below, or go to the <Link to="/collections/plain" className="link">plain basics</Link>.</PageHead>
      <section className="wrap py-6 lg:py-10" aria-label="Schools"><SchoolTable ground="white" /></section>
    </>
  );
}
