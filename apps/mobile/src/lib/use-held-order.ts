import { useState } from "react";

/**
 * Rows in the order they stood in when the minute began. One that was just marked keeps its place until then: else the next
 * one's button would come to lie under the same finger, and a second press would mark that one too. `idOf` is a module
 * function.
 *
 *   const rows = useHeldOrder(arriving, now, idOfArriving);
 */
export function useHeldOrder<Row>(
  rows: readonly Row[],
  now: Date,
  idOf: (row: Row) => string,
): readonly Row[] {
  const [held, setHeld] = useState({ now, ids: rows.map(idOf) });
  if (held.now !== now) setHeld({ now, ids: rows.map(idOf) });
  // Whoever was written down since stands last until the order is taken anew.
  const place = (row: Row): number => {
    const at = held.ids.indexOf(idOf(row));
    return at === -1 ? held.ids.length : at;
  };
  return [...rows].sort((one, other) => place(one) - place(other));
}
