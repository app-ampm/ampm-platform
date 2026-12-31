import { useRouter } from "expo-router";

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

import { SearchField } from "@/components/search-field";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { ConsoleQueueRow } from "./console-queue-row";
import { type ConsoleView } from "./console-address";
import { longestWaitFirst, queueQuery } from "./console.format";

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

const NOT_FOUND = {
  title: "No chat found",
  text: "Try another part of the client’s name, or of what it is about.",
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
function QueueCards({ conversations, view, words, openId, linkTo }: QueueCardsProps) {
  const { isDesktop } = useWindowClass();
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes ?? 15;
  const now = new Date();
  const isWaiting = view === "waiting" && !words;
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
  /** Whom it is searched for; while it is, it shows every chat that names them, whichever view is open. */
  readonly words: string;
  /** The conversation open beside the queue, on paper in it. */
  readonly openId?: string | undefined;
  readonly linkTo: (id: string) => PageLink;
}

/** The chats of the view, or those the search found. */
function QueueBody(props: ConsoleQueueProps) {
  const goToSignIn = useGoToSignIn();
  const { view, words } = props;
  const conversations = useConversations(queueQuery(view, words));
  if (conversations.isPending) return <QueueLoading />;
  if (conversations.isError)
    return (
      <QueryErrorState
        error={conversations.error}
        onRetry={conversations.refetch}
        onSignIn={goToSignIn}
      />
    );
  if (conversations.items.length === 0) {
    const none = words ? NOT_FOUND : EMPTY[view];
    return (
      <EmptyState
        icon="message"
        title={none.title}
        description={none.text}
        testID="console-queue-empty"
      />
    );
  }
  return <QueueCards {...props} conversations={conversations} />;
}

/**
 * The inbox's queue (Admin-Inbox, Team-Inbox): one card a chat, with a search for one client's above them.
 * Kept current by the chat socket while it shows. The search is in the address, as the view is, so it holds
 * while chats open beside it.
 *
 *   <ConsoleQueue view="waiting" words="" openId={id} linkTo={linkTo} />
 */
export function ConsoleQueue(props: ConsoleQueueProps) {
  const router = useRouter();
  const { words } = props;
  useChatInboxLive();
  return (
    <Stack gap={3}>
      <SearchField
        label="Search the chats"
        hint="Client or subject"
        initialWords={words}
        onSearch={(next) => {
          if (next !== words) router.setParams({ q: next || undefined });
        }}
        testID="console-search"
      />
      <QueueBody {...props} />
    </Stack>
  );
}
