import { use } from "react";

import { useMe } from "@ampm/api-client";

import { TeamLookContext } from "./team-look";

/**
 * Whether it is known who is signed in, or that it can't be: a page laid out by role waits for it. Once `/me` has
 * failed it stays known. A part that asks again puts the query back to pending, and a page that waited for that would
 * take the part away and show it again without end.
 */
export function useIsMeKnown(): boolean {
  const { isPending, errorUpdateCount } = useMe();
  return !isPending || errorUpdateCount > 0;
}

/**
 * Whether the person has the team's new look, for a page that is laid out anew in it; null until `/me` says, so that
 * nobody sees one layout turn into the other.
 *
 *   const isNewLook = useIsNewLook();
 *   if (isNewLook === null) return <LeadsLoading />;
 */
export function useIsNewLook(): boolean | null {
  const hasLook = use(TeamLookContext) !== null;
  const isKnown = useIsMeKnown();
  if (hasLook) return true;
  return isKnown ? false : null;
}
