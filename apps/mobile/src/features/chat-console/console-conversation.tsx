import { QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import {
  ConsoleThreadHeading,
  ConsoleThreadMessages,
  type ConsoleThreadState,
} from "./console-thread";

/**
 * One conversation in the console: its heading (state, holder, Close), then the thread, and on a
 * desktop the composer under it. Loading and refusal keep the column's shape.
 */
export function ConsoleConversation({
  conversationId,
  thread,
  withComposer,
}: {
  readonly conversationId: string;
  readonly thread: ConsoleThreadState;
  readonly withComposer: boolean;
}) {
  const goToSignIn = useGoToSignIn();
  const conversation = thread.conversation;
  if (conversation.isPending)
    return (
      <Stack gap={3} testID="console-thread-loading">
        <Skeleton className="h-10 w-3/5" />
        <Skeleton className="h-24 w-full" />
      </Stack>
    );
  if (conversation.isError)
    return (
      <QueryErrorState
        error={conversation.error}
        onRetry={conversation.refetch}
        onSignIn={goToSignIn}
        notFound={{ title: "Conversation not found" }}
      />
    );
  return (
    <Stack gap={4} className="flex-1">
      <ConsoleThreadHeading conversation={conversation.data} thread={thread} />
      <ConsoleThreadMessages
        conversationId={conversationId}
        thread={thread}
        withComposer={withComposer}
      />
    </Stack>
  );
}
