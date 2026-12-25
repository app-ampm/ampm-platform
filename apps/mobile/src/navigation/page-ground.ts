import { useEffect } from "react";

import { useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import type { Ground } from "@ampm/ui";

import { keepLastGround, readLastGround } from "@/lib/last-ground";
import { useIsSignedIn } from "@/lib/session";

import { chromeAudience, isAudienceRoute, routeAudience } from "./chrome-audience";
import { hasTeamLook } from "./team-look";

/** What a client sees, shown to the team: it stands on night, as it does for the client. */
const CLIENTS_VIEW = "/preview";

/** Whether the path is one of the team's for this person: the account pages are, for them alone. */
function isTeamsPage(pathname: string, me: MeResponse | undefined): boolean {
  if (pathname.endsWith(CLIENTS_VIEW)) return false;
  if (me) return hasTeamLook(me) && chromeAudience(pathname, me.principal.type) === "staff";
  const isPortalsAlone = routeAudience(pathname) === "client";
  return readLastGround() === "day" && isAudienceRoute(pathname) && !isPortalsAlone;
}

/**
 * What the page at an address stands on (D-352): day for the team on its own pages, once the new look is theirs, and
 * night for everybody else and everywhere else. Until `/me` answers it is what they had last time on this device.
 *
 *   const groundAt = useGroundAt();
 *   <PageGround ground={groundAt(pathname)}>…</PageGround>
 */
export function useGroundAt(): (pathname: string) => Ground {
  const hasSession = useIsSignedIn();
  // Only what the frame or the tab bar has asked for already.
  const me = useMe({ enabled: false }).data;
  return (pathname) => (hasSession && isTeamsPage(pathname, me) ? "day" : "night");
}

/** Notes it on the device for the next visit, and forgets it with the session: the next person may have none. */
export function useKeepGround(): void {
  const hasSession = useIsSignedIn();
  const me = useMe({ enabled: false }).data;
  const isKnown = !hasSession || me !== undefined;
  const isDay = hasSession && hasTeamLook(me);
  useEffect(() => {
    if (isKnown) keepLastGround(isDay ? "day" : "night");
  }, [isKnown, isDay]);
}
