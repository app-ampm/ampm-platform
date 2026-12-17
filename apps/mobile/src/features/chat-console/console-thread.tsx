import { View } from "react-native";

import { useChatMessages, useStaffAccess } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import { Button, Callout, ChatComposer, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { MESSAGE_MAX_LENGTH } from "@/features/chat/chat.format";
import { ThreadMessages } from "@/features/chat/thread-messages";
import type { useChatThread } from "@/features/chat/use-chat-thread";

import { CannedReplies } from "./canned-replies";
import { ConsoleAssign } from "./console-assign";
import { holderLabel, queueChip } from "./console.format";
import { RaiseEnquiryAction } from "./raise-enquiry-action";

export type ConsoleThreadState = ReturnType<typeof useChatThread>;

/** The reply grant of live chat (permission-matrix §5.9 row 259); read-only roles have none. */
const REPLY_KEY = "creative.live_chat_conversations_messages.create";

/** The subject over the account and holder, the state, assign, and Close while it is open. */
export function ConsoleThreadHeading({
  conversation,
  thread,
}: {
  readonly conversation: ConversationView;
  readonly thread: ConsoleThreadState;
}) {
  const chip = queueChip(conversation, new Date(), Number.MAX_SAFE_INTEGER);
  return (
    <Stack gap={3} testID="console-thread-heading">
      <Stack gap={1}>
        <Text variant="eyebrow">{`${conversation.accountName} · ${holderLabel(conversation)}`}</Text>
        <Text variant="heading" accessibilityRole="header">
          {conversation.subject}
        </Text>
      </Stack>
      <Row gap={2} align="center" wrap>
        <StatusChip label={chip.label} tone={chip.tone} size="sm" />
        <ConsoleAssign conversation={conversation} />
        <RaiseEnquiryAction conversation={conversation} />
        {conversation.status !== "closed" ? (
          <Button
            variant="ghost"
            size="sm"
            loading={thread.close.isPending}
            onPress={() => thread.close.mutate(conversation.id)}
            testID="console-close"
          >
            Close
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}

/**
 * The foot of the thread: the canned replies and the composer, the closed note above them; a role that
 * may only read is told so instead.
 */
export function ConsoleComposer({ thread }: { readonly thread: ConsoleThreadState }) {
  const access = useStaffAccess();
  const topic = thread.conversation.data?.topic ?? "general";
  // Hotel and Guest Relations reply on their own topics only (§5.9 row 259); the server decides.
  const canReply =
    access.holds(REPLY_KEY) ||
    (topic !== "general" && access.holdsFor(REPLY_KEY, { subjects: [topic] }));
  if (!canReply)
    return <Callout kind="info" title="You can read this conversation but not reply." />;
  const closed = thread.conversation.data?.status === "closed";
  return (
    <Stack gap={2}>
      {closed ? <Callout kind="info" title="Closed. A reply opens it again." /> : null}
      <CannedReplies onPick={thread.changeDraft} />
      <ChatComposer
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!thread.conversation.data}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder="Reply"
        testID="console-composer"
      />
    </Stack>
  );
}

/**
 * The thread as staff read it (TW-98): their own side's messages name who wrote them. On a desktop the
 * composer sits under it in the column; on a phone the screen's footer holds it.
 */
export function ConsoleThreadMessages({
  conversationId,
  thread,
  withComposer,
}: {
  readonly conversationId: string;
  readonly thread: ConsoleThreadState;
  readonly withComposer: boolean;
}) {
  const messages = useChatMessages(conversationId);
  return (
    <View className="flex-1 gap-3">
      <ThreadMessages messages={messages} typing={thread.typing} namesOwn />
      {withComposer ? <ConsoleComposer thread={thread} /> : null}
    </View>
  );
}
