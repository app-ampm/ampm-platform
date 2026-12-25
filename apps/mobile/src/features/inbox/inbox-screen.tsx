import type { ReactNode } from "react";

import { useChatInboxLive, useMe } from "@ampm/api-client";
import {
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  SectionError,
  Stack,
  Text,
} from "@ampm/ui";

import { inboxTitle } from "@/features/chat-console/console.format";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";

import { InboxList } from "./inbox-list";
import { inboxSubtitle, KINDS } from "./inbox.format";
import { useInbox, type Inbox } from "./use-inbox";
import { useMinute } from "./use-minute";

/** Has the chats read again as soon as a client writes. */
function LiveChats() {
  useChatInboxLive();
  return null;
}

/** Nothing could be read at all: why, once, and the way to try again. */
function NothingRead({ failed }: Pick<Inbox, "failed">) {
  const goToSignIn = useGoToSignIn();
  return (
    <QueryErrorState
      error={failed[0]?.error}
      onRetry={() => failed.forEach(({ retry }) => retry())}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to see who is waiting" }}
    />
  );
}

/** What waits, under what could not be read. */
function Waiting({ items, failed, isFloor, kinds, now }: Inbox & { readonly now: Date }) {
  if (failed.length > 0 && failed.length === kinds.length) return <NothingRead failed={failed} />;
  return (
    <Stack gap={4.5}>
      {failed.map(({ kind, error, retry }) => (
        <SectionError
          key={kind}
          title={`The ${KINDS[kind].many} are missing here`}
          error={error}
          onRetry={retry}
        />
      ))}
      {items.length > 0 ? (
        <Stack gap={2.5}>
          <InboxList items={items} now={now} />
        </Stack>
      ) : null}
      {items.length === 0 && failed.length === 0 && !isFloor ? (
        <EmptyState
          icon="inbox"
          title="Everyone has an answer"
          description="Whoever writes to AMPM or asks for something shows here."
          testID="inbox-empty"
        />
      ) : null}
      {isFloor ? (
        <Text tone="muted" className="px-2 text-sm">
          More are waiting. Each kind has a page of its own with the rest.
        </Text>
      ) : null}
    </Stack>
  );
}

/** Before it is known who asks, or for a role that answers nobody. */
function NotOpen() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see who is waiting" }}
      />
    );
  }
  if (!me.data) return <TableLoading testID="inbox-loading" />;
  return <EmptyState icon="lock" title="The inbox isn’t part of your role" />;
}

export interface InboxScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The first page of the team's Inbox (`/inbox`): everyone who waits for AMPM in one list, from the chats, the
 * enquiries and the families' requests this person has, the longest wait first.
 *
 *   <InboxScreen tabBar={<AppTabBar />} />
 */
export function InboxScreen({ tabBar }: InboxScreenProps) {
  const now = useMinute();
  const inbox = useInbox(now);
  const { kinds, items, isPending, failed, isFloor } = inbox;
  // A number that leaves a list out would be a wrong one, and so would none while more wait than were read.
  const isRead = kinds.length > 0 && !isPending && failed.length === 0;
  const isCounted = isRead && (items.length > 0 || !isFloor);
  const late = items.filter(({ isLate }) => isLate).length;
  const header = (
    <ScreenHeader
      title={inboxTitle(isCounted ? items.length : null, isFloor)}
      subtitle={kinds.length > 0 && !isPending ? inboxSubtitle(kinds, late) : undefined}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header} testID="inbox">
      {kinds.includes("chat") ? <LiveChats /> : null}
      {kinds.length === 0 ? <NotOpen /> : null}
      {kinds.length > 0 && isPending ? <TableLoading testID="inbox-loading" /> : null}
      {kinds.length > 0 && !isPending ? <Waiting {...inbox} now={now} /> : null}
    </Screen>
  );
}
