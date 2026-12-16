import { usePathname } from "expo-router";

import { useMe } from "@ampm/api-client";

import { useIsSignedIn } from "@/lib/session";
import { chromeAudience, isAudienceRoute } from "@/navigation/chrome-audience";

/**
 * Whether a demo prospect is signed in and on a portal route, where DM-01's strip shows. `/me` is asked
 * only with a session and on a portal or workspace route, as the app chrome asks it, so the sign-in
 * screen never asks a question it could only be refused.
 *
 *   const isDemoProspect = useIsDemoProspect();
 */
export function useIsDemoProspect(): boolean {
  const hasSession = useIsSignedIn();
  const pathname = usePathname();
  const asks = hasSession && isAudienceRoute(pathname);
  const me = useMe({ enabled: asks });
  if (!asks || me.data?.principal.type !== "demo") return false;
  return chromeAudience(pathname, "demo") === "client";
}
