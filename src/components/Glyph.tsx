// Garments drawn in the site's own line: one 2px weight, round joins, one yellow detail each, on a 48 by 48 field.
// The item tiles, the menu, the quick chips, a product row with no photo yet and the empty basket all draw from
// here, so a garment looks the same wherever it stands for a type. A type the store adds later is drawn as a plain
// top until its own is added.
import type { ReactNode } from "react";

const Y = ({ d }: { d: string }) => <path className="y" d={d} />;

export const GLYPHS = {
  trousers: <><Y d="M15 8h18l.6 6H14.4z" /><path d="M15 8h18l3 33h-9l-3-21-3 21h-9z" /><path d="M14.4 14h19.2" /></>,
  shirt: <><Y d="M27 24h6v6h-6z" /><path d="M18 7l-10 6 4 9 4-2v21h16V20l4 2 4-9-10-6-6 6z" /><path d="M24 13v28M18 7l2 9 4-3 4 3 2-9" /></>,
  polo: <><Y d="M18 8l6 7-4 4zM30 8l-6 7 4 4z" /><path d="M18 8l-9 5-3 9 6 3 3-5v21h18V20l3 5 6-3-3-9-9-5-6 7z" /><path d="M24 15v9M18 8l2 11 4-4 4 4 2-11" /></>,
  sweatshirt: <><Y d="M14 36h20v5H14z" /><path d="M18 8c2 4 10 4 12 0l8 4 5 23h-6l-3-12v18H14V23l-3 12H5l5-23z" /><path d="M14 36h20" /></>,
  knitwear: <><path d="M18 8l6 11 6-11 8 4 5 23h-6l-3-12v18H14V23l-3 12H5l5-23z" /><path d="M24 19v22" /><circle className="y dot" cx="27.5" cy="26" r="1.8" /><circle className="y dot" cx="27.5" cy="33" r="1.8" /></>,
  skirt: <><Y d="M15 9h18v6H15z" /><path d="M15 9h18v6l6 25H9l6-25z" /><path d="M15 15h18M20 15l-3 25M24 15v25M28 15l3 25" /></>,
  blazer: <><Y d="M28 27h6v6a3 3 0 01-6 0z" /><path d="M17 7l-8 5-3 25h6l2-10v14h20V27l2 10h6l-3-25-8-5" /><path d="M17 7l7 16 7-16M24 23v18M28 27h6v6a3 3 0 01-6 0z" /></>,
  pe: <><Y d="M33 12h4l3 23h-5z" /><path d="M11 12h26l3 23H27l-3-11-3 11H8z" /><path d="M10.500 17h27M33 17l2 18" /></>,
  bag: <><rect className="y" x="17" y="28" width="14" height="9" rx="2" /><path d="M16 17a8 8 0 0116 0v1a4 4 0 014 4v16a3 3 0 01-3 3H15a3 3 0 01-3-3V22a4 4 0 014-4z" /><path d="M20 11a4 4 0 018 0v2M16 18h16" /><rect x="17" y="28" width="14" height="9" rx="2" /></>,
  tie: <><Y d="M21.3 26l6.600 4 1 4-8.800-5.400z" /><path d="M20.500 7h7l-1.600 6 4.600 19-6.500 9-6.500-9 4.600-19z" /><path d="M22 13h4" /></>,
  /** A plain top: a type with no drawing of its own yet. */
  top: <><Y d="M15 34h18v7H15z" /><path d="M18 8c2 4 10 4 12 0l9 5-3 9-5-2v21H17V20l-5 2-3-9z" /><path d="M15 34h18" /></>,
  /** A school: its crest, as a shield with a tick. */
  crest: <><path d="M24 6l15 5.500V22c0 9-6.500 15.500-15 19-8.500-3.500-15-10-15-19V11.500z" /><path className="y-line" d="M17 23.500l5 5 9-10" /></>,
  basket: <><Y d="M11 26h26l-.8 5H11.800z" /><path d="M8 18h32l-3.200 20.500a3 3 0 01-3 2.500H14.200a3 3 0 01-3-2.500z" /><path d="M17 18l4-11M31 18l-4-11" /></>,
} satisfies Record<string, ReactNode>;
export type GlyphName = keyof typeof GLYPHS;

/** The glyph for a garment type as the catalogue names it ("Polo shirts", "PE kit"), or for a product's title. */
export function glyphFor(type: string): GlyphName {
  const t = type.toLowerCase();
  if (/polo/.test(t)) return "polo";
  if (/sweat|jumper|fleece/.test(t)) return "sweatshirt";
  if (/knit|cardigan/.test(t)) return "knitwear";
  if (/blazer|jacket|coat/.test(t)) return "blazer";
  if (/\bpe\b|shorts\b.*\bpe|t-shirt/.test(t)) return /t-shirt/.test(t) ? "top" : "pe";
  if (/shirt|blouse/.test(t)) return "shirt";
  if (/trouser|shorts/.test(t)) return "trousers";
  if (/skirt|pinafore|dress/.test(t)) return "skirt";
  if (/bag|backpack/.test(t)) return "bag";
  if (/tie\b|accessor/.test(t)) return "tie";
  return "top";
}

/** The drawing alone, at a size. Decorative: the words beside it say what it is. */
export function GlyphArt({ name, size = 32 }: { name: GlyphName; size?: number }) {
  return <svg className="glyph" viewBox="0 0 48 48" width={size} height={size} aria-hidden focusable="false">{GLYPHS[name]}</svg>;
}

/** The drawing on its white square, as it stands at the start of a tile or a menu entry. */
export function Glyph({ name, className = "" }: { name: GlyphName; className?: string }) {
  return <span className={`glyph-box ${className}`} aria-hidden><GlyphArt name={name} /></span>;
}

const ICONS = {
  search: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l5 5" /></>,
  basket: <><path d="M4 9h16l-1.600 10.500a1.500 1.500 0 01-1.500 1.300H7.100a1.500 1.500 0 01-1.500-1.300z" /><path d="M8.500 9l2-5.500M15.500 9l-2-5.500" /></>,
  shop: <><rect x="4" y="4" width="6.500" height="6.500" rx="1.500" /><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500" /><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500" /><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500" /></>,
  school: <><path d="M12 3.500l8 3v5.500c0 4.500-3.300 7.700-8 9.500-4.700-1.800-8-5-8-9.500V6.500z" /><path d="M8.500 12l2.500 2.500 4.500-5" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  pin: <><path d="M12 21s6.500-6 6.500-11a6.500 6.500 0 00-13 0c0 5 6.500 11 6.500 11z" /><circle cx="12" cy="10" r="2.300" /></>,
  van: <><path d="M3 6.500h10.500v10H3zM13.500 10h4l3 3.500v3h-7z" /><circle cx="7.500" cy="17.500" r="1.800" /><circle cx="16.500" cy="17.500" r="1.800" /></>,
  back: <><path d="M8 5L4 9l4 4" /><path d="M4 9h10a5 5 0 010 10H9" /></>,
  tick: <path d="M5.500 12.500l4.200 4.200 8.800-9.400" />,
  plus: <path d="M12 6v12M6 12h12" />,
  minus: <path d="M6 12h12" />,
  chev: <path d="M9 6l6 6-6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  phone: <path d="M6.500 3.500h3l1.500 4.500-2 1.500a11 11 0 005.500 5.500l1.500-2 4.500 1.500v3a2 2 0 01-2 2A15.500 15.500 0 014.500 5.500a2 2 0 012-2z" />,
  ruler: <><rect x="2.500" y="8" width="19" height="8" rx="1.500" /><path d="M6.500 8v3M10 8v4M13.500 8v3M17 8v4" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof ICONS;

/** A small line icon for a control or a fact: the same stroke everywhere. */
export function Icon({ name, size = 24, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <svg className={`ico ${className}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden focusable="false">{ICONS[name]}</svg>;
}
