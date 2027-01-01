import { useCallback } from "react";
import { useCart } from "./cart";

// Adding from a row of a list keeps the shopper on the list. The basket's own `add` (lib/cart.tsx) opens the
// basket after every add; a parent working down a school's list then had to close it each time (measured in the
// v13 audit: 3 of the 13 taps for three items). A quiet add goes through the same `add`, and the drawer stays shut
// for it: the row confirms in place and the basket count bumps. The kit and the product page still open the basket.
export const quiet = { n: 0 };

export function useQuietAdd() {
  const { add, setOpen } = useCart();
  return useCallback(async (handle: string, size: string | null, qty = 1) => {
    quiet.n++;
    try { await add(handle, size, qty); }
    finally { setOpen(false); window.setTimeout(() => { quiet.n--; }, 0); }
  }, [add, setOpen]);
}
