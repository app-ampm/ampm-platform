import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useChatInboxLive, useConversations } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListItem,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { conversationChip, lastActivity, lastMessageLine } from "./chat.format";

type Conversations = ReturnType<typeof useConversations>;

/** What a screen reader says for a row: the subject, unread or the state, the last line, and when. */
function spokenRow(conversation: ConversationView, when: string): string {
  const unread = conversation.unreadCount;
  const state = unread > 0 ? `${unread} unread` : conversationChip(conversation.status).label;
  return [conversation.subject, state, lastMessageLine(conversation), when]
    .filter(Boolean)
    .join(". ");
}

/** One conversation: its subject, who wrote last, when, and the unread count or its state. */
function ConversationRow({
  conversation,
  isFirst,
}: {
  readonly conversation: ConversationView;
  readonly isFirst: boolean;
}) {
  const router = useRouter();
  const chip = conversationChip(conversation.status);
  const unread = conversation.unreadCount;
  const when = lastActivity(conversation, new Date());
  const said = spokenRow(conversation, when);
  return (
    <ListItem
      tone="plain"
      title={conversation.subject}
      subtitle={lastMessageLine(conversation) || undefined}
      meta={when}
      trailing={
        unread > 0 ? (
          <Badge count={unread} />
        ) : (
          <StatusChip label={chip.label} tone={chip.tone} size="sm" />
        )
      }
      showChevron
      onPress={() =>
        router.push({ pathname: "/portal/chat/[id]", params: { id: conversation.id } })
      }
      accessibilityLabel={said}
      className={isFirst ? "border-t-0" : undefined}
      testID={`conversation-${conversation.id}`}
    />
  );
}

/** The conversations, latest first, in one glass card, then Load more. */
function ConversationList({ conversations }: { readonly conversations: Conversations }) {
  return (
    <Stack gap={3}>
      <Card padding="sm" className="py-1">
        {conversations.items.map((conversation, index) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            isFirst={index === 0}
          />
        ))}
      </Card>
      <LoadMore
        hasMore={conversations.hasMore}
        loading={conversations.isLoadingMore}
        failed={conversations.loadMoreError}
        onLoadMore={conversations.loadMore}
        testID="conversations-load-more"
      />
    </Stack>
  );
}

/** Loading, error and empty, then the conversations, latest first, and Load more. */
function ConversationsBody({ conversations }: { readonly conversations: Conversations }) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  if (conversations.isPending) {
    return (
      <Card padding="sm" testID="conversations-loading">
        <Stack gap={2}>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </Stack>
      </Card>
    );
  }
  if (conversations.isError) {
    return (
      <QueryErrorState
        error={conversations.error}
        onRetry={conversations.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to chat with AMPM" }}
      />
    );
  }
  if (conversations.items.length === 0) {
    return (
      <EmptyState
        icon="inbox"
        title="No conversations yet"
        description="Ask AMPM a quick question; the team answers here."
        action={{ label: "Start a conversation", onPress: () => router.push("/portal/chat/new") }}
        testID="conversations-empty"
      />
    );
  }
  return <ConversationList conversations={conversations} />;
}

/**
 * CP-42's conversations (W4 slice 4c, D-222): the client's chats with AMPM, latest first, each with its
 * unread count or its state, kept current by the chat socket. "New conversation" opens one. At
 * `/portal/chat`, from the home's chat card and, on a desktop, the top navigation's Chat.
 */
export function ChatListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const router = useRouter();
  const conversations = useConversations({ status: "all" });
  useChatInboxLive();
  return (
    <Screen
      width="content"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Live chat"
          title="Chat with AMPM"
          subtitle="Quick answers from your AMPM team. Anything that changes your plan becomes a request."
          onBack={() => router.back()}
          actions={
            <Button size="sm" onPress={() => router.push("/portal/chat/new")} testID="chat-new">
              New conversation
            </Button>
          }
        />
      }
    >
      <ConversationsBody conversations={conversations} />
    </Screen>
  );
}
