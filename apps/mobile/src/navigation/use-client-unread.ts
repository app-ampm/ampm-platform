import { useMe, useOwnUnreadCount } from "@ampm/api-client";

import { useIsSignedIn } from "@/lib/session";

import { audienceOf } from "./routes";

/**
 * How many of a client's or demo prospect's own notices are unread, for the More tab, the More pill of
 * the portal's top navigation and the Notifications row (CP-39, D-210). Zero for staff, whose notices
 * have their own log, and while nobody is signed in: the count is never asked for them.
 *
 * @example
 * const unread = useClientUnreadCount(); // 3
 */
export function useClientUnreadCount(): number {
  const hasSession = useIsSignedIn();
  const me = useMe({ enabled: hasSession });
  const isClient = me.data ? audienceOf(me.data.principal.type) === "client" : false;
  const count = useOwnUnreadCount({ enabled: hasSession && isClient });
  return isClient ? (count.data?.unread ?? 0) : 0;
}
