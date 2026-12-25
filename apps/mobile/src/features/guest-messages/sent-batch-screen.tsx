import { useState, type ReactNode } from "react";

import {
  useCancelGuestBatch,
  useGuestBatch,
  useGuestMessages,
  useMe,
  useRetryGuestBatch,
  type GuestBatchOf,
} from "@ampm/api-client";
import type { GuestBatch, GuestMessageStatus } from "@ampm/core";
import {
  Button,
  ConfirmSheet,
  EmptyState,
  FilterChip,
  LoadMore,
  QueryErrorState,
  Row,
  ScrollRow,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { PageFigures, type PageFigure } from "@/components/page-figures";
import { Panel } from "@/components/panel";
import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingInvitationsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import {
  batchChip,
  batchName,
  batchWhen,
  homesWords,
  NOT_THEIRS_TO_SEND,
  openedShare,
  percentWords,
} from "./guest-messages.format";
import { MessageRows } from "./message-rows";

const SIGN_IN = "Sign in to see what was sent";
const NOT_FOUND = {
  title: "We couldn’t find this",
  description: "It may be of another wedding, or somebody else’s to look after.",
};

/** The batch in figures: whom it went to, and how far it came. */
function figuresOf({ counts }: GuestBatch): PageFigure[] {
  const { homes, sent, delivered, failed, opened } = counts;
  const went = sent + delivered;
  const share = openedShare(counts);
  return [
    { key: "homes", label: "Homes", value: String(homes), note: "In this batch" },
    { key: "sent", label: "Sent", value: String(went), note: `${delivered} known to have arrived` },
    ...(opened === null
      ? []
      : [
          {
            key: "opened",
            label: "Opened",
            value: String(opened),
            note: share === null ? "Nothing went yet" : `${percentWords(share)} of those sent`,
          },
        ]),
    {
      key: "failed",
      label: "Didn’t arrive",
      value: String(failed),
      note: failed > 0 ? "Put their number or email right" : "None",
      isLate: failed > 0,
    },
  ];
}

interface ActionsProps {
  readonly of: GuestBatchOf;
  readonly batch: GuestBatch;
}

/** Sends what did not arrive once more, at once or in the morning. */
function SendAgain({ of, batch }: ActionsProps) {
  const retry = useRetryGuestBatch(of);
  const change = useSheetChange(() => undefined);
  const { failed } = batch.counts;
  const again = (): void => {
    if (retry.isPending) return;
    change(retry, undefined, ({ homes }) => ({
      title: `Sending it to ${homesWords(homes)} again`,
      tone: "success",
    }));
  };
  return (
    <Button
      variant="secondary"
      icon="refresh"
      loading={retry.isPending}
      onPress={again}
      testID="batch-retry"
    >
      {failed === 1 ? "Send the failed one again" : `Send the ${failed} failed ones again`}
    </Button>
  );
}

/** How many of a batch have still to go, on their own or by hand. */
const leftOf = ({ counts: { waiting, sending, byHand } }: GuestBatch): number =>
  waiting + sending + byHand;

/** Stops what has not gone, once somebody says so twice. */
function CallOff({ of, batch }: ActionsProps) {
  const [isAsking, setAsking] = useState(false);
  const cancel = useCancelGuestBatch(of);
  const change = useSheetChange(() => setAsking(false));
  const callOff = (): void => {
    if (cancel.isPending) return;
    change(cancel, undefined, () => ({ title: "Called off", tone: "success" }));
  };
  return (
    <>
      <Button variant="ghost" onPress={() => setAsking(true)} testID="batch-cancel">
        Call off the rest
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title="Call off the rest?"
        description={`${homesWords(leftOf(batch))} won’t get it. What has gone can’t be taken back.`}
        confirmLabel="Call it off"
        cancelLabel="Keep it"
        destructive
        loading={cancel.isPending}
        onConfirm={callOff}
        testID="batch-cancel-ask"
      />
    </>
  );
}

/** What can still be done about a batch, for whoever may; nothing once it is called off. */
function BatchActions({ of, batch }: ActionsProps) {
  const { messages } = useGuestPermissions();
  const canRetry = messages.canSend && batch.counts.failed > 0;
  const canCallOff = messages.canChange && leftOf(batch) > 0;
  if (batch.state === "cancelled" || (!canRetry && !canCallOff)) return null;
  return (
    <Row gap={2} wrap>
      {canRetry ? <SendAgain of={of} batch={batch} /> : null}
      {canCallOff ? <CallOff of={of} batch={batch} /> : null}
    </Row>
  );
}

type View = "all" | Extract<GuestMessageStatus, "by_hand" | "failed" | "waiting" | "cancelled">;

/** The ways to look at a batch's messages: everyone's, and those that are somewhere. */
function viewsOf({ counts }: GuestBatch) {
  const views: { readonly view: View; readonly label: string; readonly count: number }[] = [
    { view: "all", label: "All", count: counts.homes },
    { view: "by_hand", label: "To send by hand", count: counts.byHand },
    { view: "failed", label: "Didn’t arrive", count: counts.failed },
    { view: "waiting", label: "Waiting", count: counts.waiting },
    { view: "cancelled", label: "Not sent", count: counts.cancelled },
  ];
  return views.filter(({ view, count }) => view === "all" || count > 0);
}

/** The households of the batch, each with where its message is. */
function BatchMessages({ of, batch }: ActionsProps) {
  const views = viewsOf(batch);
  const [chosen, choose] = useState<View>(batch.counts.byHand > 0 ? "by_hand" : "all");
  // The last one of a view may have been settled: there is nothing left to look at in it.
  const view = views.some((each) => each.view === chosen) ? chosen : "all";
  const { projectId, batchId } = of;
  const messages = useGuestMessages(
    projectId,
    { batchId, status: view === "all" ? undefined : view },
    { keepPreviousData: true },
  );
  return (
    <Panel title="The homes" testID="batch-messages">
      <ScrollRow bleeds contentClassName="gap-2" accessibilityLabel="Which messages">
        {views.map((each) => (
          <FilterChip
            key={each.view}
            label={each.label}
            count={each.count}
            selected={each.view === view}
            onPress={() => choose(each.view)}
            testID={`batch-view-${each.view}`}
          />
        ))}
      </ScrollRow>
      {messages.isPending ? <Skeleton className="h-48 w-full" testID="messages-loading" /> : null}
      {messages.isError ? (
        <SectionError title="The messages" error={messages.error} onRetry={messages.refetch} />
      ) : (
        <MessageRows projectId={projectId} messages={messages.items} />
      )}
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
        testID="messages-load-more"
      />
    </Panel>
  );
}

function BatchPage({ of, batch }: ActionsProps) {
  const now = new Date();
  return (
    <Stack gap={4.5}>
      <Row gap={4} justify="between" align="end" wrap>
        <Stack gap={1} className="min-w-48 flex-1">
          <Text variant="title" accessibilityRole="header">
            {batchName(batch)}
          </Text>
          <Text tone="muted">
            {[batchWhen(batch, now), batch.askedBy ? `by ${batch.askedBy.name}` : "by itself"]
              .filter(Boolean)
              .join(", ")}
          </Text>
        </Stack>
        <StatusChip {...batchChip(batch, now)} />
      </Row>
      <PageFigures figures={figuresOf(batch)} testID="batch-figures" />
      <BatchActions of={of} batch={batch} />
      <BatchMessages of={of} batch={batch} />
    </Stack>
  );
}

function SentBody({ of }: { readonly of: GuestBatchOf }) {
  const { isOff, messages } = useGuestPermissions();
  const isKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  const batch = useGuestBatch(of, { enabled: messages.canRead });
  if (isKnown && !messages.canRead) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIRS_TO_SEND)} testID="sent-not-theirs" />;
  }
  if (batch.data) return <BatchPage of={of} batch={batch.data} />;
  if (!batch.isError) return <PartLoading testID="sent-batch-loading" />;
  return (
    <QueryErrorState
      error={batch.error}
      onRetry={() => void batch.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: SIGN_IN }}
      notFound={NOT_FOUND}
    />
  );
}

export interface SentBatchScreenProps extends GuestBatchOf {
  readonly tabBar?: ReactNode;
}

/**
 * One batch of an invitation (TW-41, Admin-Invitations' "See", D-373): how far it came, whom it did not reach, and the
 * messages somebody of the team sends by hand.
 *
 *   <SentBatchScreen projectId={projectId} batchId={batchId} tabBar={<AppTabBar />} />
 */
export function SentBatchScreen({ projectId, batchId, tabBar }: SentBatchScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="invitations"
      title="What was sent"
      home={weddingInvitationsHref(projectId)}
      backLabel="Back to the invitations"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="sent-batch"
    >
      {() => <SentBody of={{ projectId, batchId }} />}
    </WeddingPartScreen>
  );
}
