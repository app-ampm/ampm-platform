import { useChatInboxLive } from "@ampm/api-client";

import { isPortalRoute } from "./chrome-audience";
import { useIsChatClient } from "./client-chat";

function ChatLive() {
  useChatInboxLive();
  return null;
}

/**
 * Holds the chat socket while a client is in the portal, on any of its screens (D-222): the badges and
 * lists move the moment AMPM replies, and the API knows the app is open, so it sends no email for a
 * reply that shows here. Off the portal's routes (sign-in, the entry redirect) it asks nothing. Draws
 * nothing.
 */
export function ClientChatPresence({ pathname }: { readonly pathname: string }) {
  const onPortal = isPortalRoute(pathname);
  return useIsChatClient(onPortal) && onPortal ? <ChatLive /> : null;
}
