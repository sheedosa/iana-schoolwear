import type { School } from "./shopify";

// The school search, made forgiving. A parent types the name as they say it: no apostrophe, a curly one from a
// phone keyboard, "saint" for "St", any case, a stray space. Both sides are folded to the same plain words before
// they are compared, each typed word has to start a word of the school's name or area, and a name match is listed
// before an area match. (Baymard: search must cope with symbols and abbreviations.)

/** Lower case, no accents, apostrophes dropped (so "Anne's" and "Annes" are one word), other punctuation as spaces. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2018\u2019\u02bc\u0060\u00b4]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bsaint\b/g, "st")
    .trim();
}
const FILLER = new Set(["primary", "school", "the", "of", "uniform"]);
const wordsOf = (text: string) => { const f = fold(text); return f ? f.split(" ") : []; };

/** One wrong, missing or extra letter, for a typed word of four letters or more ("gaton" for "Gatton", "alen" for
    "Allen", "anns" for "Annes"). Shorter words get no tolerance: "st" one letter out would match half the list. */
function near(typed: string, word: string): boolean {
  if (typed.length < 4) return false;
  for (const len of [typed.length - 1, typed.length, typed.length + 1]) {
    if (len > word.length || len < 1) continue;
    if (within1(typed, word.slice(0, len))) return true;
  }
  return false;
}
function within1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** How well one school answers the typed words: lower is better, null is no match.
    0 the name starts with the text, 1 every word starts a word of the name, 2 the area is needed, 3 a near miss. */
function rank(s: School, typed: string[]): number | null {
  const name = [...new Set([...wordsOf(s.name), ...wordsOf(s.short)])];
  const area = wordsOf(s.area);
  const text = typed.join(" ");
  if (fold(s.name).startsWith(text) || fold(s.short).startsWith(text)) return 0;
  let worst = 1, skipped = 0;
  for (const t of typed) {
    if (name.some((w) => w.startsWith(t))) continue;
    if (area.some((w) => w.startsWith(t))) { worst = Math.max(worst, 2); continue; }
    if ([...name, ...area].some((w) => near(t, w))) { worst = 3; continue; }
    // A true word the data leaves out of a name ("Penwortham primary", "Gatton school") is passed over, so long
    // as another typed word has found the school.
    if (FILLER.has(t)) { skipped++; continue; }
    return null;
  }
  if (skipped === typed.length) return null;
  return worst;
}

/** The schools that answer what was typed, best first; the list's own order breaks a tie. Nothing typed: every school. */
export function matchSchools(schools: School[], q: string): School[] {
  const typed = wordsOf(q);
  if (!typed.length) return schools;
  return schools
    .map((s, i) => ({ s, i, r: rank(s, typed) }))
    .filter((x): x is { s: School; i: number; r: number } => x.r !== null)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.s);
}
