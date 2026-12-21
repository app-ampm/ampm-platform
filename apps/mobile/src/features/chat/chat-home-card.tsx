import { useRouter } from "expo-router";

import { Badge, Button, Card, Icon, Row, Stack, Text } from "@ampm/ui";

import { useClientChatUnread, useIsChatClient } from "@/navigation/client-chat";

/** What the card says: how many conversations AMPM answered, or what the chat is for. */
function cardLine(waiting: number): string {
  if (waiting === 1) return "AMPM replied in one conversation.";
  if (waiting > 1) return `AMPM replied in ${waiting} conversations.`;
  return "Ask a quick question; your AMPM team answers here.";
}

/**
 * P5's "Chat with AMPM" on the client's home (CP-42, D-222): the conversations holding a reply they
 * have not read, counted on the badge, and the way into the chat. Clients only.
 */
export function ChatHomeCard({ className }: { readonly className?: string | undefined }) {
  const router = useRouter();
  const waiting = useClientChatUnread();
  if (!useIsChatClient()) return null;
  return (
    <Card className={className} testID="chat-home-card">
      <Stack gap={3}>
        <Row gap={2} align="center">
          <Icon name="message" size="sm" tone="highlight" />
          <Text variant="eyebrow">Live chat</Text>
          <Badge count={waiting} />
        </Row>
        <Text variant="heading">Chat with AMPM</Text>
        <Text variant="bodySmall" tone="muted">
          {cardLine(waiting)}
        </Text>
        <Button
          variant="night"
          size="sm"
          onPress={() => router.push("/portal/chat")}
          className="self-start"
          testID="chat-home-open"
        >
          Open chat
        </Button>
      </Stack>
    </Card>
  );
}
