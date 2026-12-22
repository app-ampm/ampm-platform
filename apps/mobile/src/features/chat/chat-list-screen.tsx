import type { ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { useChatInboxLive, useConversations } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import {
  Avatar,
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
  Text,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { ChatSide } from "./chat-side";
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

/** One conversation: who answers, what about, the last line, and when; or how many are unread. */
function ConversationRow({ conversation }: { readonly conversation: ConversationView }) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const unread = conversation.unreadCount;
  const when = lastActivity(conversation, new Date());
  return (
    <ListItem
      tone={isWide ? "plain" : "night"}
      leading={<Avatar name={answeringName(conversation)} tone="highlight" />}
      title={conversation.subject}
      titleLines={2}
      subtitle={lastMessageLine(conversation) || undefined}
      trailing={
        unread > 0 ? (
          <Badge count={unread} size="md" />
        ) : (
          <Text variant="bodySmall" tone="muted">
            {when}
          </Text>
        )
      }
      onPress={() =>
        router.push({ pathname: "/portal/chat/[id]", params: { id: conversation.id } })
      }
      accessibilityLabel={spokenRow(conversation, when)}
      testID={`conversation-${conversation.id}`}
    />
  );
}

/** The conversations, latest first, then Load more. */
function ConversationList({ conversations }: { readonly conversations: Conversations }) {
  return (
    <Stack gap={2.5} className="md:gap-0">
      {conversations.items.map((conversation) => (
        <ConversationRow key={conversation.id} conversation={conversation} />
      ))}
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

/** Loading, error and empty, then the conversations. */
function ConversationsBody({ conversations }: { readonly conversations: Conversations }) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  if (conversations.isPending)
    return (
      <Stack gap={2.5} testID="conversations-loading">
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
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
        action={{
          label: "Write to AMPM",
          onPress: () => router.push("/portal/chat/new"),
          variant: "primary",
        }}
        testID="conversations-empty"
      />
    );
  return <ConversationList conversations={conversations} />;
}

function NewButton({ isWide }: { readonly isWide: boolean }) {
  const router = useRouter();
  return (
    <Button
      size="sm"
      icon="plus"
      onPress={() => router.push("/portal/chat/new")}
      accessibilityLabel="New conversation"
      testID="chat-new"
    >
      {isWide ? "Ask something else" : "New"}
    </Button>
  );
}

/**
 * CP-42's conversations (D-222): the client's chats with AMPM, latest first, each with its unread count
 * or its last day, kept current by the chat socket. On a phone each is a card of its own; at a desk they
 * stand on Portal-Chat's night card, beside what the chat is for. At `/portal/chat`.
 */
export function ChatListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const back = useBackTo("/portal");
  const { isWide, isDesktop } = useWindowClass();
  const conversations = useConversations({ status: "all" });
  useChatInboxLive();
  const body = <ConversationsBody conversations={conversations} />;
  const trailing = conversations.items.length > 0 ? <NewButton isWide={isWide} /> : undefined;
  if (!isWide)
    return (
      <Screen
        width="content"
        tabBar={tabBar}
        header={<ScreenHeader title="Chat" onBack={back} trailing={trailing} />}
      >
        {body}
      </Screen>
    );
  return (
    <Screen width="split" tabBar={tabBar}>
      <View className="flex-row items-start gap-5.5">
        <Card className="min-h-96 min-w-0 flex-1 gap-4 rounded-3xl md:px-6.5 md:pb-5 md:pt-5.5">
          <ScreenHeader title="Chat with AMPM" titleClassName="lg:text-4xl" trailing={trailing} />
          {body}
        </Card>
        {isDesktop ? <ChatSide /> : null}
      </View>
    </Screen>
  );
}
