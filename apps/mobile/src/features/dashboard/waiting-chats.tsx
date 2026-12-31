import { View } from "react-native";

import type { ConversationView } from "@ampm/core";
import { Avatar, Badge, Button, ListItem, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { consoleHref } from "../chat-console/console-address";
import { waitingMinutes, waitLabel } from "../chat-console/console.format";
import type { ChatSummary } from "./dashboard.format";

/** How many waiting conversations the card lists; the console has the rest. */
const SHOWN = 4;

/** One client who waits: their words, and for how long. */
function WaitingRow({ conversation }: { readonly conversation: ConversationView }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={conversation.accountName}
      subtitle={conversation.lastMessage?.body ?? conversation.subject}
      leading={<Avatar name={conversation.accountName} tone="highlight" />}
      trailing={
        <Text weight="bold" tone="muted" className="text-md">
          {waitLabel(waitingMinutes(conversation, new Date()) ?? 0)}
        </Text>
      }
      {...link(consoleHref("waiting", conversation.id))}
      testID={`dashboard-chat-${conversation.id}`}
    />
  );
}

/**
 * "Waiting for a reply" (Admin-Home): the clients waiting on AMPM in chat, longest wait first, each
 * opening its thread in the console, under a gold count of how many wait.
 *
 *   <WaitingChats chats={chatSummary(items, hasMore, alertMinutes, now)} />
 */
export function WaitingChats({ chats }: { readonly chats: ChatSummary }) {
  const link = usePageLink();
  const count = `${chats.waiting.length}${chats.isFloor ? "+" : ""}`;
  return (
    <Panel
      title="Waiting for a reply"
      trailing={
        chats.waiting.length > 0 ? <Badge label={count} tone="brand" size="md" /> : undefined
      }
      className="flex-1 gap-1"
      testID="dashboard-chats"
    >
      {chats.waiting.length === 0 ? (
        <Text tone="muted">No client is waiting for a reply.</Text>
      ) : null}
      {chats.waiting.slice(0, SHOWN).map((conversation) => (
        <WaitingRow key={conversation.id} conversation={conversation} />
      ))}
      <View className="flex-1" />
      <Button
        variant="ink"
        fullWidth
        {...link("/chat")}
        className="mt-2"
        testID="dashboard-open-inbox"
      >
        Open the inbox
      </Button>
    </Panel>
  );
}
