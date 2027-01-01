import { Callout, ChatComposer, Stack } from "@ampm/ui";

import { MESSAGE_MAX_LENGTH } from "@/features/chat/chat.format";
import type { useChatThread } from "@/features/chat/use-chat-thread";

import { CannedReplies } from "./canned-replies";
import { useMayReply } from "./use-may-reply";

export type ConsoleThreadState = ReturnType<typeof useChatThread>;

/** Whether this person may answer: Hotel and Guest Relations on their own topics only; the server decides. */
export function useCanReply(thread: ConsoleThreadState): boolean {
  return useMayReply()(thread.conversation.data?.topic ?? "general");
}

/**
 * Where the team answers (AConsole): the saved replies over the field, and Send beside it. A role that may only read is
 * told so instead.
 *
 *   <ConsoleComposer thread={thread} />
 */
export function ConsoleComposer({ thread }: { readonly thread: ConsoleThreadState }) {
  const canReply = useCanReply(thread);
  const conversation = thread.conversation.data;
  if (!canReply) return <Callout kind="info" title="You can read this chat, but not reply." />;
  return (
    <Stack gap={3}>
      {conversation?.status === "closed" ? (
        <Callout kind="info" title="This one is closed. A reply opens it again." />
      ) : null}
      <CannedReplies onPick={thread.changeDraft} />
      <ChatComposer
        look="pill"
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!conversation}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder={`Write to ${conversation?.accountName ?? "the client"}`}
        testID="console-composer"
      />
    </Stack>
  );
}
