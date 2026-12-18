import { useRouter } from "expo-router";

import { Badge, Card, Link, ListItem, Row, Stack, Text } from "@ampm/ui";

import { consoleHref, waitingMinutes, waitLabel } from "../chat-console/console.format";
import type { ChatSummary } from "./dashboard.format";

/** How many waiting conversations the panel lists; the console has the rest. */
const SHOWN = 4;

/**
 * T1's "Open conversations": the clients waiting on a reply, longest wait first, each opening its thread
 * in the console, under a gold count of how many wait.
 *
 *   <OpenConversationsPanel chats={chatSummary(items, hasMore, alertMinutes, now)} />
 */
export function OpenConversationsPanel({ chats }: { readonly chats: ChatSummary }) {
  const router = useRouter();
  const now = new Date();
  const count = `${chats.waiting.length}${chats.isFloor ? "+" : ""}`;
  return (
    <Card testID="dashboard-chats">
      <Stack gap={3}>
        <Row justify="between" align="center" gap={3}>
          <Text variant="heading">Open conversations</Text>
          {chats.waiting.length > 0 ? <Badge label={`${count} waiting`} tone="brand" /> : null}
        </Row>
        {chats.waiting.length === 0 ? (
          <Text variant="bodySmall" tone="muted">
            No client is waiting on a reply.
          </Text>
        ) : (
          chats.waiting
            .slice(0, SHOWN)
            .map((conversation) => (
              <ListItem
                key={conversation.id}
                tone="plain"
                title={conversation.accountName}
                subtitle={conversation.lastMessage?.body ?? conversation.subject}
                meta={waitLabel(waitingMinutes(conversation, now) ?? 0)}
                onPress={() => router.push(consoleHref("active", conversation.id))}
                testID={`dashboard-chat-${conversation.id}`}
              />
            ))
        )}
        <Link href="/chat" variant="standalone">
          Open the chat console →
        </Link>
      </Stack>
    </Card>
  );
}
