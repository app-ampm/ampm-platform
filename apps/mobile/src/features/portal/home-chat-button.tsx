import { View } from "react-native";

import { Button, uiCopy } from "@ampm/ui";

import { useClientChatUnread, useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

/**
 * The way into the chat over a phone's hero (Main), with a dot while AMPM's reply is unread; the portal's top
 * navigation carries it from 768.
 */
export function HomeChatButton() {
  const link = usePageLink();
  const canChat = useIsChatClient();
  const unread = useClientChatUnread();
  if (!canChat) return null;
  const label = "Chat with AMPM";
  return (
    <View>
      <Button
        variant="night"
        size="sm"
        icon="message"
        accessibilityLabel={unread > 0 ? `${label}, ${uiCopy.tabBar.badge(unread)}` : label}
        {...link("/portal/chat")}
        testID="home-chat"
      />
      {unread > 0 ? (
        // Absolute: the dot stands on the button's shoulder.
        <View
          aria-hidden
          className="pointer-events-none absolute right-0 top-0 h-3 w-3 rounded-full bg-highlight"
          testID="home-chat-unread"
        />
      ) : null}
    </View>
  );
}
