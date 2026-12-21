import { useStaffAccess } from "@ampm/api-client";
import { Callout, ChatComposer, Stack } from "@ampm/ui";

import { MESSAGE_MAX_LENGTH } from "@/features/chat/chat.format";
import type { useChatThread } from "@/features/chat/use-chat-thread";
import { useWindowClass } from "@/navigation/use-window-class";

import { CannedReplies } from "./canned-replies";
import { SavedReplies } from "./saved-replies";

export type ConsoleThreadState = ReturnType<typeof useChatThread>;

/** The reply grant of live chat (permission-matrix §5.9 row 259); read-only roles have none. */
const REPLY_KEY = "creative.live_chat_conversations_messages.create";

/** Whether this person may answer: Hotel and Guest Relations on their own topics only; the server decides. */
export function useCanReply(thread: ConsoleThreadState): boolean {
  const access = useStaffAccess();
  const topic = thread.conversation.data?.topic ?? "general";
  return (
    access.holds(REPLY_KEY) ||
    (topic !== "general" && access.holdsFor(REPLY_KEY, { subjects: [topic] }))
  );
}

/**
 * Where the team answers: a paper card with the saved replies beside a named Send at a desk
 * (Admin-Inbox), the quick answers over the field on a phone (Team-Chat). A role that may only read is
 * told so instead.
 */
export function ConsoleComposer({ thread }: { readonly thread: ConsoleThreadState }) {
  const { isDesktop } = useWindowClass();
  const canReply = useCanReply(thread);
  const conversation = thread.conversation.data;
  if (!canReply) return <Callout kind="info" title="You can read this chat, but not reply." />;
  const client = conversation?.accountName ?? "the client";
  return (
    <Stack gap={2.5}>
      {conversation?.status === "closed" ? (
        <Callout kind="info" title="This one is closed. A reply opens it again." />
      ) : null}
      {isDesktop ? null : <CannedReplies onPick={thread.changeDraft} />}
      <ChatComposer
        look={isDesktop ? "desk" : "paper"}
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!conversation}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder={`Write to ${client}`}
        sendLabel={isDesktop ? "Send reply" : `Send to ${client}`}
        tools={<SavedReplies onPick={thread.changeDraft} />}
        testID="console-composer"
      />
    </Stack>
  );
}
