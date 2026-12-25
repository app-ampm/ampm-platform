import { useChatUnread, useMe } from "@ampm/api-client";

import { useIsSignedIn } from "@/lib/session";

/** Whether the signed-in person is a client, the one audience that chats with AMPM (demo prospects do not). */
export function useIsChatClient(asks = true): boolean {
  const hasSession = useIsSignedIn();
  const me = useMe({ enabled: hasSession && asks });
  return hasSession && me.data?.principal.type === "client";
}

/**
 * How many of a client's conversations hold a reply they have not read (CP-42, D-222), for the home's
 * chat card and the Chat pill of the portal's top navigation. Zero for everyone else.
 *
 * @example
 * const waiting = useClientChatUnread(); // 2
 */
export function useClientChatUnread(): number {
  const isClient = useIsChatClient();
  const unread = useChatUnread({ enabled: isClient });
  return isClient ? (unread.data?.conversations ?? 0) : 0;
}
