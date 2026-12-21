import type { ReactNode } from "react";

import type { ConversationView } from "@ampm/core";
import { QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import type { ConsoleThreadState } from "./console-composer";

/** The chat once it is here; its loading shape before, and the reason when it cannot be. */
export function ConversationGate({
  thread,
  children,
}: {
  readonly thread: ConsoleThreadState;
  readonly children: (conversation: ConversationView) => ReactNode;
}) {
  const goToSignIn = useGoToSignIn();
  const { conversation } = thread;
  if (conversation.isPending)
    return (
      <Stack gap={4} testID="console-thread-loading">
        <Skeleton className="h-12 w-3/5" />
        <Skeleton className="h-20 w-4/5" />
        <Skeleton className="h-20 w-3/5" />
      </Stack>
    );
  if (conversation.isError)
    return (
      <QueryErrorState
        error={conversation.error}
        onRetry={conversation.refetch}
        onSignIn={goToSignIn}
        notFound={{ title: "Chat not found" }}
      />
    );
  return children(conversation.data);
}
