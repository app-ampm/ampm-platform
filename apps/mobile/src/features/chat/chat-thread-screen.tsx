import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useChatMessages } from "@ampm/api-client";
import type { ChatMessageView } from "@ampm/core";
import { Callout, Card, ChatComposer, ConfirmSheet, QueryErrorState, Screen } from "@ampm/ui";

import { chatRequestStanding, requestHref } from "@/features/requests/requests.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { composerPlaceholder, MESSAGE_MAX_LENGTH } from "./chat.format";
import { ChatRequestLink } from "./chat-request-link";
import { ChatSide } from "./chat-side";
import { ChatThreadHeader } from "./chat-thread-header";
import { ThreadMessages } from "./thread-messages";
import { useChatRequestLinks } from "./use-chat-request-links";
import { useChatThread } from "./use-chat-thread";

type Thread = ReturnType<typeof useChatThread>;

interface CloseSheetProps {
  readonly thread: Thread;
  readonly open: boolean;
  readonly onDone: () => void;
}

/** Asks before closing; a new message opens the conversation again. */
function CloseSheet({ thread, open, onDone }: CloseSheetProps) {
  const id = thread.conversation.data?.id;
  return (
    <ConfirmSheet
      open={open}
      onClose={onDone}
      title="Close this conversation?"
      description="Write in it again whenever you like, and it opens again."
      confirmLabel="Close it"
      loading={thread.close.isPending}
      onConfirm={() => {
        if (id) thread.close.mutate(id, { onSettled: onDone });
      }}
      testID="thread-close-sheet"
    />
  );
}

/** The composer, with the closed conversation's note above it. */
function ThreadFooter({ thread }: { readonly thread: Thread }) {
  const { isWide } = useWindowClass();
  const isClosed = thread.conversation.data?.status === "closed";
  return (
    <View className="gap-3">
      {isClosed ? (
        <Callout kind="info" title="This one is closed. Write to open it again." />
      ) : null}
      <ChatComposer
        look={isWide ? "pill" : "bar"}
        placeholder={composerPlaceholder(thread.conversation.data, isWide)}
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!thread.conversation.data}
        maxLength={MESSAGE_MAX_LENGTH}
      />
    </View>
  );
}

interface FrameProps {
  readonly conversationId: string;
  readonly header: ReactNode;
  readonly footer: ReactNode;
  readonly children: ReactNode;
}

/** App-Chat: the name at the top, the words, and the field at the foot of the screen. */
function PhoneThread({ header, footer, children }: FrameProps) {
  return (
    <Screen width="content" scroll={false} header={header} footer={footer} testID="chat-thread">
      {children}
    </Screen>
  );
}

/** Portal-Chat: all of it on one night card, beside what the chat is for. */
function DeskThread({ conversationId, header, footer, children }: FrameProps) {
  const { isDesktop } = useWindowClass();
  return (
    <Screen width="split" scroll={false} testID="chat-thread">
      <View className="min-h-0 flex-1 flex-row gap-5.5">
        <Card className="min-h-0 min-w-0 flex-1 gap-4 rounded-3xl md:px-6.5 md:pb-5 md:pt-5.5">
          {header}
          {children}
          {footer}
        </Card>
        {isDesktop ? <ChatSide currentId={conversationId} hasOthers /> : null}
      </View>
    </Screen>
  );
}

/** The words, and under one of the family's the request it became. */
function Words({
  conversationId,
  thread,
}: Pick<FrameProps, "conversationId"> & Pick<CloseSheetProps, "thread">) {
  const messages = useChatMessages(conversationId);
  const requestOf = useChatRequestLinks(conversationId);
  const link = usePageLink();
  const under = ({ id, mine }: ChatMessageView) => {
    const request = requestOf(id);
    if (!request) return null;
    const standing = chatRequestStanding(request.status);
    return (
      <ChatRequestLink
        {...{ request, standing }}
        link={link(requestHref(request.id))}
        isAtEnd={mine}
      />
    );
  };
  return <ThreadMessages messages={messages} typing={thread.typing} under={under} />;
}

/**
 * CP-42's thread (App-Chat, Portal-Chat): the messages oldest first by day, AMPM's typing, and the field
 * at the foot. AMPM's replies are marked read as they show; new ones, typing and read receipts arrive
 * through the chat socket. At `/portal/chat/[id]`.
 */
export function ChatThreadScreen({ conversationId }: { readonly conversationId: string }) {
  const goToSignIn = useGoToSignIn();
  const { isWide } = useWindowClass();
  const thread = useChatThread(conversationId);
  const [isClosing, setIsClosing] = useState(false);
  const failed = thread.conversation.isError ? thread.conversation.error : null;
  const Frame = isWide ? DeskThread : PhoneThread;
  return (
    <Frame
      conversationId={conversationId}
      header={
        <ChatThreadHeader
          conversation={thread.conversation.data}
          onClose={() => setIsClosing(true)}
        />
      }
      footer={failed ? undefined : <ThreadFooter thread={thread} />}
    >
      {failed ? (
        <QueryErrorState
          error={failed}
          onRetry={thread.conversation.refetch}
          onSignIn={goToSignIn}
        />
      ) : (
        <Words conversationId={conversationId} thread={thread} />
      )}
      <CloseSheet thread={thread} open={isClosing} onDone={() => setIsClosing(false)} />
    </Frame>
  );
}
