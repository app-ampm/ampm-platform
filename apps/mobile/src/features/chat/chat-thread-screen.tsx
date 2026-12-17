import { useState } from "react";
import { useRouter } from "expo-router";

import type { ConversationView } from "@ampm/core";
import {
  Button,
  Callout,
  ChatComposer,
  ConfirmSheet,
  QueryErrorState,
  Screen,
  ScreenHeader,
  StatusChip,
} from "@ampm/ui";
import { useChatMessages } from "@ampm/api-client";

import { useGoToSignIn } from "@/navigation/sign-in";

import { conversationChip, MESSAGE_MAX_LENGTH } from "./chat.format";
import { ThreadMessages } from "./thread-messages";
import { useChatThread } from "./use-chat-thread";

type Thread = ReturnType<typeof useChatThread>;

/** The subject, who at AMPM is answering, the state, and Close while it is open. */
function ThreadHeader({
  conversation,
  onClose,
}: {
  readonly conversation: ConversationView | undefined;
  readonly onClose: () => void;
}) {
  const router = useRouter();
  const chip = conversation ? conversationChip(conversation.status) : null;
  const answering = conversation?.assignee ? `${conversation.assignee.name} · AMPM` : "AMPM team";
  return (
    <ScreenHeader
      eyebrow={conversation ? answering : undefined}
      title={conversation?.subject ?? "Conversation"}
      onBack={() => router.back()}
      trailing={chip ? <StatusChip label={chip.label} tone={chip.tone} size="sm" /> : null}
      actions={
        conversation && conversation.status !== "closed" ? (
          <Button variant="ghost" size="sm" onPress={onClose} testID="thread-close">
            Close conversation
          </Button>
        ) : null
      }
    />
  );
}

/** Asks before closing; a new message opens the conversation again. */
function CloseSheet({
  thread,
  open,
  onDone,
}: {
  readonly thread: Thread;
  readonly open: boolean;
  readonly onDone: () => void;
}) {
  const id = thread.conversation.data?.id;
  return (
    <ConfirmSheet
      open={open}
      onClose={onDone}
      title="Close this conversation?"
      description="You can write in it again at any time; that opens it again."
      confirmLabel="Close conversation"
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
  const closed = thread.conversation.data?.status === "closed";
  return (
    <>
      {closed ? (
        <Callout kind="info" title="This conversation is closed. Write to open it again." />
      ) : null}
      <ChatComposer
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!thread.conversation.data}
        maxLength={MESSAGE_MAX_LENGTH}
      />
    </>
  );
}

/**
 * CP-42's thread (P9 on a phone, C8 on a desktop; W4 slice 4c, D-222): the messages oldest first by
 * day, AMPM's typing, and the composer at the foot. AMPM's replies are marked read as they show; new
 * ones, typing and read receipts arrive through the chat socket. At `/portal/chat/[id]`.
 */
export function ChatThreadScreen({ conversationId }: { readonly conversationId: string }) {
  const goToSignIn = useGoToSignIn();
  const thread = useChatThread(conversationId);
  const messages = useChatMessages(conversationId);
  const [closing, setClosing] = useState(false);
  const failed = thread.conversation.isError ? thread.conversation.error : null;
  return (
    <Screen
      width="content"
      scroll={false}
      header={
        <ThreadHeader conversation={thread.conversation.data} onClose={() => setClosing(true)} />
      }
      footer={failed ? undefined : <ThreadFooter thread={thread} />}
      testID="chat-thread"
    >
      {failed ? (
        <QueryErrorState
          error={failed}
          onRetry={thread.conversation.refetch}
          onSignIn={goToSignIn}
        />
      ) : (
        <ThreadMessages messages={messages} typing={thread.typing} />
      )}
      <CloseSheet thread={thread} open={closing} onDone={() => setClosing(false)} />
    </Screen>
  );
}
