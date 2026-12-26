import { useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import type { DayKeeper } from "@/lib/day-store/day-keeper";
import { DAY_KEEPER } from "@/lib/day-store/keeper";
import { keepsWeddings } from "@/lib/day-store/keeps-weddings";
import { useIsSignedIn } from "@/lib/session";

import { useDayPull } from "./use-day-pull";

function Keeping({ keeper, me }: { readonly keeper: DayKeeper; readonly me: MeResponse }) {
  useDayPull(keeper, me);
  return null;
}

/**
 * Keeps the weddings of whoever is signed in on their phone, for when there is no signal (D-412). Mounted once beside
 * the navigator; draws nothing, and does nothing in a browser, for a demo prospect, or while the wedding day is switched off.
 *
 *   <PushHost />
 *   <DayKeeperHost />
 */
export function DayKeeperHost() {
  const hasSession = useIsSignedIn();
  const me = useMe({ enabled: hasSession && DAY_KEEPER !== null }).data;
  if (DAY_KEEPER === null || !hasSession || !me || !keepsWeddings(me)) return null;
  return <Keeping keeper={DAY_KEEPER} me={me} />;
}
