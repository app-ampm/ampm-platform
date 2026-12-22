import { useChatConsole, useChatInboxLive, useConversations } from "@ampm/api-client";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { ConsoleQueueRow } from "./console-queue-row";
import { longestWaitFirst, viewQuery, type ConsoleView } from "./console.format";

/** What each view says when it has nothing. */
const EMPTY: Readonly<Record<ConsoleView, { readonly title: string; readonly text: string }>> = {
  waiting: {
    title: "Everyone has an answer",
    text: "A client’s message shows here as they write.",
  },
  mine: { title: "You have no open chats", text: "Take one that’s waiting, and it stays here." },
  unassigned: { title: "Every chat has someone", text: "One that nobody has taken shows here." },
  active: { title: "No open chats", text: "A client’s message shows here as they write." },
  closed: { title: "Nothing closed yet", text: "A chat comes here once someone closes it." },
};

function QueueLoading() {
  return (
    <Stack gap={2.5} testID="console-queue-loading">
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </Stack>
  );
}

type Conversations = ReturnType<typeof useConversations>;

interface QueueCardsProps extends ConsoleQueueProps {
  readonly conversations: Conversations;
}

/** The chats as cards, the longest wait first where people wait, then the rest on request. */
function QueueCards({ conversations, view, openId, linkTo }: QueueCardsProps) {
  const { isDesktop } = useWindowClass();
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes ?? 15;
  const now = new Date();
  const isWaiting = view === "waiting";
  const shown = isWaiting ? longestWaitFirst(conversations.items) : conversations.items;
  return (
    <Stack gap={2.5}>
      {shown.map((conversation, index) => (
        <ConsoleQueueRow
          key={conversation.id}
          conversation={conversation}
          now={now}
          alertMinutes={alertMinutes}
          isOpen={conversation.id === openId}
          isRaised={isDesktop ? conversation.id === openId : isWaiting && index === 0}
          linkTo={linkTo}
        />
      ))}
      <LoadMore
        hasMore={conversations.hasMore}
        loading={conversations.isLoadingMore}
        failed={conversations.loadMoreError}
        onLoadMore={conversations.loadMore}
        testID="console-load-more"
      />
      {isWaiting && shown.length > 1 ? (
        <Text weight="semibold" tone="muted" className="px-3 text-sm">
          Longest wait first
        </Text>
      ) : null}
    </Stack>
  );
}

export interface ConsoleQueueProps {
  readonly view: ConsoleView;
  /** The conversation open beside the queue, on paper in it. */
  readonly openId?: string | undefined;
  readonly linkTo: (id: string) => PageLink;
}

/**
 * The inbox's queue (Admin-Inbox, Team-Inbox): one card a chat. Kept current by the chat socket while
 * it shows.
 *
 *   <ConsoleQueue view="waiting" openId={id} linkTo={linkTo} />
 */
export function ConsoleQueue(props: ConsoleQueueProps) {
  const goToSignIn = useGoToSignIn();
  const conversations = useConversations(viewQuery(props.view));
  useChatInboxLive();
  if (conversations.isPending) return <QueueLoading />;
  if (conversations.isError)
    return (
      <QueryErrorState
        error={conversations.error}
        onRetry={conversations.refetch}
        onSignIn={goToSignIn}
      />
    );
  if (conversations.items.length === 0)
    return (
      <EmptyState
        icon="message"
        title={EMPTY[props.view].title}
        description={EMPTY[props.view].text}
        testID="console-queue-empty"
      />
    );
  return <QueueCards {...props} conversations={conversations} />;
}
