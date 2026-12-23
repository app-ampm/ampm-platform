import { Fragment, useRef, type ReactNode } from "react";
import { ScrollView, type ScrollViewInstance } from "react-native";

import type { useChatMessages } from "@ampm/api-client";
import type { ChatMessageView, ChatTypingNotice } from "@ampm/core";
import {
  Avatar,
  LoadMore,
  MessageBubble,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
  TypingIndicator,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { messageMeta, spokenSender, threadDays } from "./chat.format";

type Messages = ReturnType<typeof useChatMessages>;

interface ThreadMessagesProps {
  readonly messages: Messages;
  readonly typing: ChatTypingNotice | null;
  /** Staff: name the writer of their own side's messages too (several of them may answer). */
  readonly namesOwn?: boolean | undefined;
  /** What stands under a message: the request it became. */
  readonly under?: ((message: ChatMessageView) => ReactNode) | undefined;
}

/** Whoever wrote it, or AMPM for its system notes. */
const senderName = (message: ChatMessageView): string => message.senderName ?? "AMPM";

/** Everyone who wrote from the other side, whoever wrote first at the front. */
function otherSenders(newestFirst: readonly ChatMessageView[]): string[] {
  const oldestFirst = [...newestFirst].reverse();
  return [...new Set(oldestFirst.filter(({ mine }) => !mine).map(senderName))];
}

interface ThreadMessageProps {
  readonly message: ChatMessageView;
  readonly senders: readonly string[];
  readonly namesOwn: boolean;
}

/** One message, with its writer's initials where there is room for them. */
function ThreadMessage({ message, senders, namesOwn }: ThreadMessageProps) {
  // A phone names the other side in its header, and keeps the width for the words; the team's inbox
  // has one client a chat, named above it.
  const { isWide } = useWindowClass();
  const name = senderName(message);
  // Gold for the first who answered, peacock for the next: two people are told apart.
  const tone = senders.indexOf(name) % 2 === 0 ? "brand" : "highlight";
  return (
    <MessageBubble
      body={message.body}
      mine={message.mine}
      meta={messageMeta(message, namesOwn)}
      avatar={isWide && !namesOwn ? <Avatar name={name} tone={tone} /> : undefined}
      spokenSender={spokenSender(message, namesOwn)}
      testID={`message-${message.id}`}
    />
  );
}

/** The days of the thread, each under its name, then whoever is typing. */
function ThreadDays({ messages, typing, namesOwn = false, under }: ThreadMessagesProps) {
  const senders = otherSenders(messages.items);
  return (
    <Stack gap={3}>
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
        label="Earlier messages"
        testID="thread-load-earlier"
      />
      {threadDays(messages.items, new Date()).map((day) => (
        <Stack key={day.label} gap={3}>
          <Text
            weight="semibold"
            tone="muted"
            align="center"
            accessibilityRole="header"
            className="text-xs md:text-sm"
          >
            {day.label}
          </Text>
          {day.messages.map((message) => (
            <Fragment key={message.id}>
              <ThreadMessage {...{ message, senders, namesOwn }} />
              {under?.(message)}
            </Fragment>
          ))}
        </Stack>
      ))}
      {typing ? <TypingIndicator name={typing.name} testID="thread-typing" /> : null}
    </Stack>
  );
}

/**
 * The thread, oldest at the top (App-Chat, Portal-Chat): it opens at the newest message and moves to each new one,
 * but stays put while earlier messages load above.
 */
export function ThreadMessages({ messages, typing, namesOwn, under }: ThreadMessagesProps) {
  const goToSignIn = useGoToSignIn();
  const scroll = useRef<ScrollViewInstance>(null);
  const newest = useRef<string | null>(null);
  if (messages.isPending) {
    return (
      <Stack gap={3} testID="thread-loading">
        <Skeleton className="h-12 w-3/5" />
        <Skeleton className="h-12 w-3/5 self-end" />
      </Stack>
    );
  }
  if (messages.isError) {
    return (
      <QueryErrorState error={messages.error} onRetry={messages.refetch} onSignIn={goToSignIn} />
    );
  }
  const followNewest = (): void => {
    const id = messages.items[0]?.id ?? null;
    if (id === newest.current && !typing) return;
    newest.current = id;
    scroll.current?.scrollToEnd({ animated: false });
  };
  return (
    <ScrollView
      ref={scroll}
      className="flex-1"
      contentContainerClassName="grow justify-end pb-4"
      onContentSizeChange={followNewest}
      keyboardShouldPersistTaps="handled"
      testID="thread-scroll"
    >
      <ThreadDays {...{ messages, typing, namesOwn, under }} />
    </ScrollView>
  );
}
