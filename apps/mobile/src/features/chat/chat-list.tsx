import { View } from "react-native";
import { useRouter } from "expo-router";

import type { useConversations } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import {
  Avatar,
  Button,
  EmptyState,
  ListItem,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { answeringName, conversationState, lastActivity, lastMessageLine } from "./chat.format";

type Conversations = ReturnType<typeof useConversations>;

/** What a screen reader says for a row: the subject, unread or the state, the last line, and when. */
function spokenRow(conversation: ConversationView, when: string): string {
  const { unreadCount } = conversation;
  const state = unreadCount > 0 ? `${unreadCount} unread` : conversationState(conversation.status);
  return [conversation.subject, state, lastMessageLine(conversation), when]
    .filter(Boolean)
    .join(". ");
}

/** When it last moved, over a gold dot while something in it is not read yet. */
function WhenAndUnread({ when, isUnread }: { readonly when: string; readonly isUnread: boolean }) {
  return (
    <View className="items-end gap-2">
      <Text tone="muted" className="text-xs tabular-nums">
        {when}
      </Text>
      {isUnread ? <View className="h-2 w-2 rounded-full bg-brand" testID="unread-dot" /> : null}
    </View>
  );
}

interface RowProps {
  readonly conversation: ConversationView;
  /** Beside the open one at a desk: whether it is this one. Undefined where the list is a page of its own. */
  readonly isOpen: boolean | undefined;
}

/** One conversation: who answers, what about, the last line, and when. */
function ConversationRow({ conversation, isOpen }: RowProps) {
  const router = useRouter();
  const link = usePageLink();
  const { id, subject, status, unreadCount } = conversation;
  const when = lastActivity(conversation, new Date());
  const href = { pathname: "/portal/chat/[id]" as const, params: { id } };
  const page = link(href);
  const isBeside = isOpen !== undefined;
  return (
    <ListItem
      tone="plain"
      leading={<Avatar name={answeringName(conversation)} tone="line" />}
      title={subject}
      subtitle={(status === "closed" ? "Closed" : lastMessageLine(conversation)) || undefined}
      subtitleLines={2}
      trailing={<WhenAndUnread when={when} isUnread={unreadCount > 0} />}
      {...page}
      // From one to the next beside it: the way back still leads out of the chat.
      onPress={isBeside ? () => router.replace(href) : page.onPress}
      aria-current={isOpen ? "page" : undefined}
      accessibilityLabel={spokenRow(conversation, when)}
      className={isBeside ? (isOpen ? "bg-surface-inset px-4" : "px-4") : undefined}
      testID={`conversation-${id}`}
    />
  );
}

export interface ChatListProps {
  readonly conversations: Conversations;
  /** The one that is open beside the list, at a desk; left out where the list is the page. */
  readonly openId?: string | undefined;
}

/** The conversations, latest first, then Load more and the way to start another. */
function Conversations({ conversations, openId }: ChatListProps) {
  const link = usePageLink();
  return (
    <Stack gap={5}>
      <RowList>
        {conversations.items.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            isOpen={openId === undefined ? undefined : conversation.id === openId}
          />
        ))}
      </RowList>
      <LoadMore
        hasMore={conversations.hasMore}
        loading={conversations.isLoadingMore}
        failed={conversations.loadMoreError}
        onLoadMore={conversations.loadMore}
        testID="conversations-load-more"
      />
      <Button variant="secondary" fullWidth {...link("/portal/chat/new")} testID="chat-new">
        Start a new message
      </Button>
    </Stack>
  );
}

/**
 * The client's conversations with AMPM (AMessages, CP-42): loading, error and empty, then each with who answers, what it
 * is about, its last line and a gold dot while something is not read.
 *
 *   <ChatList conversations={conversations} openId={conversationId} />
 */
export function ChatList({ conversations, openId }: ChatListProps) {
  const link = usePageLink();
  const goToSignIn = useGoToSignIn();
  if (conversations.isPending)
    return (
      <Stack gap={2.5} testID="conversations-loading">
        <Skeleton className="h-17 w-full" />
        <Skeleton className="h-17 w-full" />
        <Skeleton className="h-17 w-full" />
      </Stack>
    );
  if (conversations.isError)
    return (
      <QueryErrorState
        error={conversations.error}
        onRetry={conversations.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to chat with AMPM" }}
      />
    );
  if (conversations.items.length === 0)
    return (
      <EmptyState
        title="Ask us anything"
        description="About a hotel, a date or your plan. Someone at AMPM answers here."
        action={{ label: "Write to AMPM", ...link("/portal/chat/new"), variant: "primary" }}
        testID="conversations-empty"
      />
    );
  return <Conversations {...{ conversations, openId }} />;
}
