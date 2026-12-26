import { useState } from "react";

import type { Arriving } from "./arriving";

const idsOf = (arriving: readonly Arriving[]): readonly string[] =>
  arriving.map(({ journey }) => journey.id);

/**
 * The households in the order they stood in when the minute began. One that was just marked as here keeps its place until
 * then: else the next one's button would come to lie under the same finger, and a second press would mark that one too.
 *
 *   const rows = useHeldOrder(arriving, now);
 */
export function useHeldOrder(arriving: readonly Arriving[], now: Date): readonly Arriving[] {
  const [held, setHeld] = useState({ now, ids: idsOf(arriving) });
  if (held.now !== now) setHeld({ now, ids: idsOf(arriving) });
  // Whoever was written down since stands last until the order is taken anew.
  const place = ({ journey }: Arriving): number => {
    const at = held.ids.indexOf(journey.id);
    return at === -1 ? held.ids.length : at;
  };
  return [...arriving].sort((one, other) => place(one) - place(other));
}
