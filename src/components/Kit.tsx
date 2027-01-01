import { Link } from "react-router-dom";
import type { School } from "../lib/shopify";
import { useSchoolKit } from "../lib/kit";
import { useSchools } from "../lib/school";
import { SchoolMark, schoolStatus } from "./SchoolFinder";
import { VLink } from "./VLink";

/** Kit progress: one segment per essential and the count in words ("2 of 3 essentials added"). The segments are
    decoration; the sentence carries the meaning (GOV.UK task list: say what is done and what is left). */
export function KitProgress({ done, total }: { done: number; total: number }) {
  return (
    <>
      <div className="progress" aria-hidden>{Array.from({ length: total }, (_, i) => <i key={i} data-on={i < done} />)}</div>
      <p className="progress-text num" aria-live="polite">{done} of {total} essentials added</p>
    </>
  );
}

/** The school chosen on this device: its mark, its name, its kit progress where it has a kit, and the way to its
    list. On Home it is the card over the hero; in the menu it is the featured column. */
export function SchoolCard({ school, className, onGo, replace = false, yellow = false }: { school: School; className: string; onGo?: () => void; replace?: boolean; yellow?: boolean }) {
  const kit = useSchoolKit(school);
  return (
    <div className={className}>
      <div className="saved-top">
        <SchoolMark school={school} size="mark-lg" eager />
        <p className="min-w-0"><span className="menu-label block">Your school</span><span className="name block">{school.name}</span><span className="t-small num block text-mute">{school.area}. {schoolStatus(school)}.</span></p>
      </div>
      {kit.show && <KitProgress done={kit.done} total={kit.bundle.length} />}
      <Link to={`/schools/${school.slug}`} replace={replace} onClick={onGo} className={`btn ${yellow ? "btn-buy" : "btn-tint"} w-full`}>Open the {school.short} {kit.show ? "kit list" : "list"}</Link>
    </div>
  );
}

/** The featured column of a desktop panel and of a listing: the chosen school, or the way to choose one. */
export function YourSchool({ onGo, replace = false }: { onGo?: () => void; replace?: boolean }) {
  const { chosen } = useSchools();
  if (chosen) {
    return (
      <div className="on-tint">
        <SchoolCard school={chosen} className="menu-feature" onGo={onGo} replace={replace} />
        <VLink to="/schools" replace={replace} onClick={onGo} className="link tap mt-1">Change school</VLink>
      </div>
    );
  }
  return (
    <div className="menu-feature on-tint">
      <p className="name">Start with your school</p>
      <p className="text-mute">Its list has the crested items, each with its sizes.</p>
      <Link to="/schools" replace={replace} onClick={onGo} className="btn btn-tint w-full">Choose your school</Link>
    </div>
  );
}
