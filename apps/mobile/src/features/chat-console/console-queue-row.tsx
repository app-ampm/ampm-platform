import { View } from "react-native";

import type { ConversationView } from "@ampm/core";
import { Avatar, Badge, Card, StatusChip, Text, type PageLink } from "@ampm/ui";

import { isOverdue, ownerLabel, rowMessage, rowTime, settledLabel } from "./console.format";

export interface ConsoleQueueRowProps {
  readonly conversation: ConversationView;
  readonly now: Date;
  /** After how many minutes with nobody on it a wait is late. */
  readonly alertMinutes: number;
  /** On paper: the open conversation at a desk, the longest wait on a phone. */
  readonly isRaised: boolean;
  readonly isOpen: boolean;
  readonly linkTo: (id: string) => PageLink;
}

/** What it is about, where it stands and who has it; only a chat nobody has taken is in gold. */
function RowChips({ conversation }: { readonly conversation: ConversationView }) {
  const settled = settledLabel(conversation);
  const isFree = conversation.assignee === null && conversation.status !== "closed";
  return (
    <View className="flex-row flex-wrap items-center gap-1.5 pt-1">
      <StatusChip label={conversation.subject} tone="info" size="sm" className="max-w-full" />
      {settled ? <StatusChip label={settled} tone="info" size="sm" /> : null}
      <StatusChip
        label={ownerLabel(conversation)}
        tone={isFree ? "danger" : "info"}
        icon={null}
        size="sm"
      />
      {conversation.unreadCount > 0 ? <Badge count={conversation.unreadCount} /> : null}
    </View>
  );
}

/** Everything the row shows, as one sentence for a screen reader. */
function spoken({ conversation, now, alertMinutes, isOpen }: ConsoleQueueRowProps): string {
  const { unreadCount } = conversation;
  const isWaiting = conversation.status === "open";
  return [
    conversation.accountName,
    conversation.subject,
    isWaiting ? `Waiting ${rowTime(conversation, now)}` : settledLabel(conversation),
    isOverdue(conversation, now, alertMinutes) ? "Late" : null,
    ownerLabel(conversation),
    unreadCount > 0 ? `${unreadCount} unread` : null,
    rowMessage(conversation),
    isOpen ? "Open" : null,
  ]
    .filter(Boolean)
    .join(". ");
}

/**
 * One chat of the inbox's queue (Admin-Inbox, Team-Inbox): the client, how long they have waited, what
 * they last said, and who has taken it. A wait that is late is in the alert colour beside "No owner".
 */
export function ConsoleQueueRow(props: ConsoleQueueRowProps) {
  const { conversation, now, alertMinutes, isRaised, linkTo } = props;
  const isLate = isOverdue(conversation, now, alertMinutes);
  return (
    <Card
      tone={isRaised ? "paper" : "night"}
      selected={props.isOpen}
      padding="none"
      {...linkTo(conversation.id)}
      accessibilityLabel={spoken(props)}
      className="flex-row gap-3 rounded-xl px-3.5 py-3 md:rounded-lg md:p-3"
      testID={`console-row-${conversation.id}`}
    >
      <Avatar name={conversation.accountName} tone="highlight" />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-baseline gap-2">
          <Text weight="extrabold" numberOfLines={1} className="flex-1">
            {conversation.accountName}
          </Text>
          <Text weight="extrabold" tone={isLate ? "alert" : "muted"} className="text-sm">
            {rowTime(conversation, now)}
          </Text>
        </View>
        <Text tone="muted" numberOfLines={2} className="text-md">
          {rowMessage(conversation)}
        </Text>
        <RowChips conversation={conversation} />
      </View>
    </Card>
  );
}
