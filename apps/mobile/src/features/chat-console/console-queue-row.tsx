import { View } from "react-native";

import type { ConversationView } from "@ampm/core";
import { Avatar, ListItem, Text, type PageLink } from "@ampm/ui";

import { isOverdue, ownerLabel, rowMessage, rowTime, settledLabel } from "./console.format";

export interface ConsoleQueueRowProps {
  readonly conversation: ConversationView;
  readonly now: Date;
  /** After how many minutes with nobody on it a wait is late. */
  readonly alertMinutes: number;
  /** Whether it is the one open beside the queue; undefined where the queue is the page. */
  readonly isOpen: boolean | undefined;
  readonly linkTo: (id: string) => PageLink;
}

const isWaiting = ({ status }: ConversationView): boolean => status === "open";

/** Everything the row shows, as one sentence for a screen reader. */
function spoken({ conversation, now, alertMinutes, isOpen }: ConsoleQueueRowProps): string {
  const { unreadCount } = conversation;
  return [
    conversation.accountName,
    conversation.subject,
    isWaiting(conversation) ? `Waiting ${rowTime(conversation, now)}` : settledLabel(conversation),
    isOverdue(conversation, now, alertMinutes) ? "Late" : null,
    ownerLabel(conversation),
    unreadCount > 0 ? `${unreadCount} unread` : null,
    rowMessage(conversation),
    isOpen ? "Open" : null,
  ]
    .filter(Boolean)
    .join(". ");
}

/** What it is about, whose turn it is once it is not AMPM's, and who has it: "Booking a visit. No owner". */
function aboutLine(conversation: ConversationView): string {
  const settled = settledLabel(conversation);
  return [conversation.subject, settled, ownerLabel(conversation)].filter(Boolean).join(". ");
}

/** How long they have waited, in gold while they wait, and that it is late; else when it last moved. */
function RowWait({ conversation, now, alertMinutes }: ConsoleQueueRowProps) {
  const isLate = isOverdue(conversation, now, alertMinutes);
  return (
    <View className="items-end gap-2">
      <Text tone={isWaiting(conversation) ? "accent" : "muted"} className="text-xs tabular-nums">
        {rowTime(conversation, now)}
      </Text>
      {isLate ? (
        <Text weight="semibold" tone="accent" className="text-xs">
          Late
        </Text>
      ) : null}
      {!isLate && conversation.unreadCount > 0 ? (
        <View className="h-2 w-2 rounded-full bg-brand" testID="unread-dot" />
      ) : null}
    </View>
  );
}

/**
 * One chat of the queue (AConsole): the client, what they last said, what it is about and who has it, and at the end how
 * long they have waited.
 */
export function ConsoleQueueRow(props: ConsoleQueueRowProps) {
  const { conversation, isOpen, linkTo } = props;
  const isBeside = isOpen !== undefined;
  return (
    <ListItem
      tone="plain"
      leading={<Avatar name={conversation.accountName} tone="line" />}
      title={conversation.accountName}
      subtitle={rowMessage(conversation)}
      subtitleLines={2}
      footer={
        <Text tone="muted" className="text-xs">
          {aboutLine(conversation)}
        </Text>
      }
      trailing={<RowWait {...props} />}
      {...linkTo(conversation.id)}
      aria-current={isOpen ? "page" : undefined}
      accessibilityLabel={spoken(props)}
      className={isBeside ? (isOpen ? "bg-surface-inset px-3.5" : "px-3.5") : undefined}
      testID={`console-row-${conversation.id}`}
    />
  );
}
