import { useGuestMessages } from "@ampm/api-client";
import { EmptyState, LoadMore, QueryErrorState, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { MessageRows } from "@/features/guest-messages/message-rows";
import { useGoToSignIn } from "@/navigation/sign-in";

const PARTS = {
  by_hand: {
    title: "To send by hand",
    about: "Open one, send it from your own WhatsApp, then say that you did.",
    none: "No message waits for somebody to send it.",
  },
  failed: {
    title: "Didn’t arrive",
    about:
      "Put the number or the email right on the household’s page. Then open the batch under its wedding’s invitations and send the failed ones again.",
    none: "Every message that went has arrived, as far as anybody can tell.",
  },
} as const;

export interface MessagesPanelProps {
  readonly projectId: string;
  readonly status: keyof typeof PARTS;
}

/**
 * The messages of a wedding that need somebody, whatever batch they are of (TW-54): those to send by hand, and those
 * that did not arrive.
 *
 *   <MessagesPanel key="failed" projectId={projectId} status="failed" />
 */
export function MessagesPanel({ projectId, status }: MessagesPanelProps) {
  const goToSignIn = useGoToSignIn();
  const messages = useGuestMessages(projectId, { status });
  const { title, about, none } = PARTS[status];
  if (messages.isPending) {
    return <Skeleton className="h-56 w-full rounded-3xl" testID="messages-loading" />;
  }
  if (messages.isError) {
    return (
      <QueryErrorState
        error={messages.error}
        onRetry={messages.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the messages" }}
      />
    );
  }
  if (messages.items.length === 0) {
    return <EmptyState icon="inbox" title="None here" description={none} testID="messages-none" />;
  }
  return (
    <Panel title={title} testID="links-messages">
      <Stack gap={3}>
        <Text tone="muted">{about}</Text>
        <MessageRows projectId={projectId} messages={messages.items} />
        <LoadMore
          hasMore={messages.hasMore}
          loading={messages.isLoadingMore}
          failed={messages.loadMoreError}
          onLoadMore={messages.loadMore}
          testID="messages-more"
        />
      </Stack>
    </Panel>
  );
}
