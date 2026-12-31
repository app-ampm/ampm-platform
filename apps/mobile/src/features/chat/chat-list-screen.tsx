import { useState, type ReactNode } from "react";

import { useChatInboxLive, useConversations } from "@ampm/api-client";
import { Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { CHAT_SUBTITLE, CHAT_TITLE } from "./chat.format";
import { ChatDesk } from "./chat-desk";
import { ChatList } from "./chat-list";
import { TalkingNote } from "./talking-note";

/** The one a desk opens with: the latest when the page came up, and still that one when another gets a reply. */
function useFirstOpen(latestId: string | undefined): string | undefined {
  const [first, setFirst] = useState(latestId);
  if (first === undefined && latestId !== undefined) setFirst(latestId);
  return first ?? latestId;
}

/**
 * CP-42's conversations (AMessages, D-222): the client's chats with AMPM, latest first, kept current by the chat socket.
 * On a phone the list is the page and each opens its own; at a desk the latest is open beside it. At `/portal/chat`.
 */
export function ChatListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const back = useBackTo("/portal");
  const { isWide } = useWindowClass();
  const isDesk = useLayoutAt("lg");
  const conversations = useConversations({ status: "all" });
  const first = useFirstOpen(conversations.items[0]?.id);
  useChatInboxLive();
  if (isDesk && first) return <ChatDesk key={first} conversationId={first} />;
  return (
    <Screen
      width={isDesk ? "wide" : "content"}
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          title={CHAT_TITLE}
          subtitle={CHAT_SUBTITLE}
          onBack={isWide ? undefined : back}
        />
      }
    >
      <ChatList conversations={conversations} />
      {conversations.items.length > 0 ? <TalkingNote /> : null}
    </Screen>
  );
}
