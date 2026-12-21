import { useOwnUnreadCount } from "@ampm/api-client";

import { useIsSignedIn } from "@/lib/session";

/**
 * How many of the signed-in person's own notices are unread (CP-39, D-210; staff too since D-250), for
 * the More tab, the staff rail's Settings, the More pill of the portal's top navigation and the
 * Notifications row. Zero while nobody is signed in: the count is never asked for them.
 *
 * @example
 * const unread = useUnreadNoticeCount(); // 3
 */
export function useUnreadNoticeCount(): number {
  const count = useOwnUnreadCount({ enabled: useIsSignedIn() });
  return count.data?.unread ?? 0;
}
