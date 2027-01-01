import { useSearchParams } from "react-router-dom";
import { SchoolTable } from "../components/SchoolFinder";
import { Seo, breadcrumbs } from "../components/Seo";
import { PageHead } from "../components/PageHead";

export function Schools() {
  const [params] = useSearchParams();
  return (
    <>
      <Seo title="Find your school" description="School uniform by school: Heathbrook, Fircroft, Allen Edwards, Trinity St Mary's, St Anne's, Gatton, St Andrew's, Vauxhall and Penwortham." path="/schools" jsonLd={breadcrumbs([{ name: "Home", path: "/" }, { name: "Schools", path: "/schools" }])} />
      <PageHead title="Choose your school" wide>Each school's page lists its crested items first, then the plain items that go with them. A school marked in store only is sold in the Tooting shop and not online yet.</PageHead>
      <section className="wrap py-6 lg:py-10" aria-label="Schools"><SchoolTable query={params.get("q") ?? ""} ground="white" /></section>
    </>
  );
}
