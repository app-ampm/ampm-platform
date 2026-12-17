import { useRouter } from "expo-router";

import { useChatConsole, useChatInboxLive, useConversations } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import {
  Badge,
  Card,
  EmptyState,
  FilterChip,
  ListItem,
  LoadMore,
  QueryErrorState,
  Row,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  cn,
} from "@ampm/ui";

import { lastActivity, lastMessageLine } from "@/features/chat/chat.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import {
  CONSOLE_VIEWS,
  holderLabel,
  queueChip,
  viewQuery,
  type ConsoleView,
} from "./console.format";

type Conversations = ReturnType<typeof useConversations>;

/** The four views as chips; the chosen one solid with a check, never colour alone. */
function ViewFilter({ view }: { readonly view: ConsoleView }) {
  const router = useRouter();
  return (
    <Row gap={2} wrap accessibilityLabel="Show conversations" testID="console-views">
      {CONSOLE_VIEWS.map((choice) => {
        const selected = choice.value === view;
        return (
          <FilterChip
            key={choice.value}
            label={choice.label}
            selected={selected}
            icon={selected ? "check" : undefined}
            onPress={() =>
              router.setParams({ view: choice.value === "active" ? undefined : choice.value })
            }
            testID={`console-view-${choice.value}`}
          />
        );
      })}
    </Row>
  );
}

interface RowProps {
  readonly conversation: ConversationView;
  readonly selected: boolean;
  readonly alertMinutes: number;
  readonly onOpen: (id: string) => void;
}

/** One conversation: the subject, the account and who holds it, the last line, its wait or state, unread. */
function QueueRow({ conversation, selected, alertMinutes, onOpen }: RowProps) {
  const now = new Date();
  const chip = queueChip(conversation, now, alertMinutes);
  const unread = conversation.unreadCount;
  const who = `${conversation.accountName} · ${holderLabel(conversation)}`;
  const said = [
    conversation.subject,
    who,
    chip.label,
    unread > 0 ? `${unread} unread` : null,
    lastMessageLine(conversation),
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <ListItem
      tone="plain"
      title={conversation.subject}
      subtitle={who}
      meta={lastActivity(conversation, now)}
      trailing={
        <Row gap={2} align="center">
          <StatusChip label={chip.label} tone={chip.tone} size="sm" />
          <Badge count={unread} />
        </Row>
      }
      onPress={() => onOpen(conversation.id)}
      accessibilityLabel={selected ? `${said}. Open` : said}
      className={cn("rounded-lg border-t-0 px-3", selected && "bg-highlight/10")}
      testID={`console-row-${conversation.id}`}
    />
  );
}

/** What each view says when it has nothing. */
const EMPTY: Record<ConsoleView, string> = {
  active: "No conversation is open. Clients' questions arrive here as they write.",
  mine: "You hold no open conversation.",
  unassigned: "Every open conversation has someone on it.",
  closed: "No conversation has been closed yet.",
};

interface QueueBodyProps {
  readonly conversations: Conversations;
  readonly view: ConsoleView;
  readonly openId: string | undefined;
  readonly alertMinutes: number;
  readonly onOpen: (id: string) => void;
}

/** The rows, the open one selected, then Load more. */
function QueueRows({ conversations, openId, alertMinutes, onOpen }: Omit<QueueBodyProps, "view">) {
  return (
    <Stack gap={1}>
      {conversations.items.map((conversation) => (
        <QueueRow
          key={conversation.id}
          conversation={conversation}
          selected={conversation.id === openId}
          alertMinutes={alertMinutes}
          onOpen={onOpen}
        />
      ))}
      <LoadMore
        hasMore={conversations.hasMore}
        loading={conversations.isLoadingMore}
        failed={conversations.loadMoreError}
        onLoadMore={conversations.loadMore}
        testID="console-load-more"
      />
    </Stack>
  );
}

/** Loading, error and each view's empty word, then the rows and Load more. */
function QueueBody({ conversations, view, openId, alertMinutes, onOpen }: QueueBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (conversations.isPending)
    return (
      <Stack gap={2} testID="console-queue-loading">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </Stack>
    );
  if (conversations.isError)
    return (
      <QueryErrorState
        error={conversations.error}
        onRetry={conversations.refetch}
        onSignIn={goToSignIn}
      />
    );
  if (conversations.items.length === 0)
    return (
      <EmptyState
        icon="message"
        title="Nothing here"
        description={EMPTY[view]}
        testID="console-queue-empty"
      />
    );
  return (
    <QueueRows
      conversations={conversations}
      openId={openId}
      alertMinutes={alertMinutes}
      onOpen={onOpen}
    />
  );
}

export interface ConsoleQueueProps {
  readonly view: ConsoleView;
  /** The conversation open beside the queue, selected in it. */
  readonly openId?: string | undefined;
  readonly onOpen: (id: string) => void;
  /** The desktop's column: the queue in its own glass panel under a heading. */
  readonly inPanel?: boolean | undefined;
}

/**
 * TW-98's queue: the view chips, then the conversations with the latest message first, each with its
 * account, holder, wait or state and unread count; one nobody holds past the configured minutes is
 * marked "Unanswered" in gold. Kept current by the chat socket while it shows.
 */
export function ConsoleQueue({ view, openId, onOpen, inPanel = false }: ConsoleQueueProps) {
  const conversations = useConversations(viewQuery(view));
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes ?? 15;
  useChatInboxLive();
  const body = (
    <Stack gap={3}>
      <ViewFilter view={view} />
      <QueueBody
        conversations={conversations}
        view={view}
        openId={openId}
        alertMinutes={alertMinutes}
        onOpen={onOpen}
      />
    </Stack>
  );
  if (!inPanel) return <Card padding="sm">{body}</Card>;
  return (
    <Card padding="none" className="flex-1 gap-3 p-5.5 md:rounded-2xl" testID="console-queue-panel">
      <Text variant="heading" className="text-3xl">
        Live chat
      </Text>
      {body}
    </Card>
  );
}
