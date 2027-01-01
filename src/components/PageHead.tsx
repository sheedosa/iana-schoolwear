import type { ReactNode } from "react";
import { VLink } from "./VLink";

export type Crumb = { to?: string; label: string };

/** The way back: the pages above this one, then this page's name. */
export function Crumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumb">
      {crumbs.map((c, i) => (
        <span key={c.label} className={`inline-flex items-center gap-x-2 ${!c.to && i > 0 ? "max-sm:hidden" : ""}`}>
          {i > 0 && <span aria-hidden>/</span>}
          {c.to ? <VLink to={c.to} className="link tap">{c.label}</VLink> : <span aria-current="page">{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** The head of a page: a tinted band with the way back, the title and one line under it. */
export function PageHead({ crumbs, title, children, wide = false }: { crumbs?: Crumb[]; title: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <div className="page-head">
      <div className="wrap">
        {crumbs ? <Crumbs crumbs={crumbs} /> : <div className="pt-4" />}
        <h1>{title}</h1>
        {children && <p className={`lede mt-2 text-mute ${wide ? "max-w-[46rem]" : "measure"}`}>{children}</p>}
      </div>
    </div>
  );
}
