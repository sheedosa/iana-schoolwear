import { GlyphArt, glyphFor } from "./Glyph";

// Quick chips: the garment types of the list in view, each one tap, each with its glyph and count. They wrap, so
// every type is in view without a sideways scroll.
// Evidence: Baymard, promote the most used filter values above the list; 79% of sites split similar products
// into categories when a filter would do. The owner's brief: "a straight selection of school clothes".

export type Chip = { id: string; label: string; n: number };

export function TypeChips({ chips, chosen, onToggle, onAll, total, label, line = false }: { chips: Chip[]; chosen: string[]; onToggle: (id: string) => void; onAll: () => void; total: number; label: string; line?: boolean }) {
  if (chips.length < 2) return null;
  return (
    <div className="chips" data-line={line} role="group" aria-label={label}>
      <button type="button" className="chip chip-all" aria-pressed={chosen.length === 0} onClick={onAll}>All <span className="n">{total}</span></button>
      {chips.map((c) => (
        <button key={c.id} type="button" className="chip" aria-pressed={chosen.includes(c.id)} onClick={() => onToggle(c.id)} aria-label={`${c.label}, ${c.n} ${c.n === 1 ? "item" : "items"}`}>
          <GlyphArt name={glyphFor(c.label)} size={24} />{c.label} <span className="n">{c.n}</span>
        </button>
      ))}
    </div>
  );
}
