import { useState } from "react";

import type { GuestWeddings } from "./use-guest-weddings";

/**
 * Whose wedding is shown: the one somebody chose, or the one the address names; else the soonest, once the weddings are
 * read. Null is all of them, undefined not known yet.
 *
 *   const { projectId, choose } = useShownWedding(weddings, opensAt);
 */
export function useShownWedding(weddings: GuestWeddings, opensAt: string | undefined) {
  const [chosen, setChosen] = useState<string | null | undefined>(opensAt);
  const [address, setAddress] = useState(opensAt);
  // The same page opened from another wedding: its address says which.
  if (address !== opensAt) {
    setAddress(opensAt);
    if (opensAt) setChosen(opensAt);
  }
  const soonest = weddings.isPending ? undefined : (weddings.items[0]?.id ?? null);
  return { projectId: chosen === undefined ? soonest : chosen, choose: setChosen };
}
