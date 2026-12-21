import { useRouter } from "expo-router";

import { Badge, Card, Icon, ListItem } from "@ampm/ui";

import { useClientChatUnread, useIsChatClient } from "@/navigation/client-chat";

/** The way into the client's hotel enquiries (Flow 2), for a client whose plan includes them. */
export function EnquiriesLink() {
  const router = useRouter();
  return (
    <ListItem
      tone="plain"
      title="Your enquiries"
      subtitle="What we asked, and what the hotels said"
      leading={<Icon name="clipboard" />}
      showChevron
      onPress={() => router.push("/portal/requests")}
      className="border-t-0"
      testID="enquiries-link"
    />
  );
}

/**
 * The way into the chat at the foot of a phone's home, with how many conversations hold a reply the
 * client has not read (CP-42); the portal's top navigation carries it from 768.
 */
export function ChatCard() {
  const router = useRouter();
  const canChat = useIsChatClient();
  const waiting = useClientChatUnread();
  if (!canChat) return null;
  return (
    <Card padding="none" className="px-4 py-1" testID="home-links">
      <ListItem
        tone="plain"
        title="Chat with AMPM"
        subtitle={waiting > 0 ? "We replied" : "Ask a quick question"}
        leading={<Icon name="message" />}
        trailing={<Badge count={waiting} />}
        showChevron
        onPress={() => router.push("/portal/chat")}
        className="border-t-0"
        testID="chat-link"
      />
    </Card>
  );
}
