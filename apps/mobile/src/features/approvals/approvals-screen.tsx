import type { ReactNode } from "react";

import { useClientApprovalCounts, useClientApprovals } from "@ampm/api-client";
import { decidedCount, type ClientApproval } from "@ampm/core";
import {
  Button,
  ProgressBar,
  Grid,
  LoadMore,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { approvalsLine, approvalsTitle, yoursFirst } from "./approvals.format";
import { DecidedList } from "./decided-list";
import { useReaderId } from "./use-reader-id";
import { WaitingCard, WaitingHero, WaitingRow } from "./waiting-approval";

type Waiting = ReturnType<typeof useClientApprovals>;

function Header({ waiting }: { readonly waiting: Waiting }) {
  const readerId = useReaderId();
  const stopOf = useWeddingStops();
  const isReady = !waiting.isPending && !waiting.isError;
  const { items = [] } = waiting;
  // The note under the title says why nothing can be answered: "tell us" would say the opposite.
  const isStopped = items.length > 0 && items.every(({ wedding }) => stopOf(wedding.id) !== null);
  const line = isStopped ? undefined : approvalsLine(yoursFirst(items), readerId);
  return (
    <ScreenHeader
      size="display"
      title={isReady ? approvalsTitle(items, waiting.hasMore) : "Approvals"}
      subtitle={isReady ? line : undefined}
    />
  );
}

/** A phone's flowers, one for each thing asked, with the way to those that are decided. */
function Progress() {
  const link = usePageLink();
  const counts = useClientApprovalCounts().data;
  if (!counts) return null;
  const decided = decidedCount(counts);
  if (decided === 0) return null;
  const total = decided + counts.waiting;
  const toGo = counts.waiting > 0 ? `, ${counts.waiting} to go` : "";
  return (
    <Stack gap={3} testID="approvals-progress">
      <ProgressBar
        value={decided / total}
        steps={total}
        label="Your approvals"
        valueText={`${decided} of ${total} done`}
      />
      <Row gap={3} justify="between" align="center">
        <Text weight="semibold" tone="muted" className="tabular-nums">
          {`${decided} decided${toGo}`}
        </Text>
        {counts.waiting > 0 ? (
          <Button
            variant="link"
            size="sm"
            {...link("/portal/approvals/decided")}
            testID="approvals-see-decided"
          >
            See decided
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}

interface CardsProps {
  readonly items: readonly ClientApproval[];
  readonly hasMany: boolean;
}

/** The soonest first: at a desk side by side, on a phone the first as a card and the rest as rows. */
function WaitingCards({ items, hasMany }: CardsProps) {
  const { isWide } = useWindowClass();
  const stopOf = useWeddingStops();
  const cards = items.map((approval, index) => {
    const isFirst = index === 0;
    const Item = isWide ? WaitingCard : isFirst ? WaitingHero : WaitingRow;
    const stop = stopOf(approval.wedding.id);
    return <Item key={approval.id} {...{ approval, isFirst, stop, hasMany }} />;
  });
  if (!isWide) return <Stack gap={3.5}>{cards}</Stack>;
  return (
    <Grid columns={{ md: 2, lg: items.length === 4 ? 4 : 3 }} gap={5}>
      {cards}
    </Grid>
  );
}

function ApprovalsLoading() {
  return (
    <Stack gap={3.5} testID="approvals-loading">
      <Skeleton className="h-80 w-full rounded-xl md:rounded-3xl" />
      <Skeleton className="h-24 w-full rounded-xl md:rounded-3xl" />
    </Stack>
  );
}

function ApprovalsBody({ waiting, hasMany }: { waiting: Waiting; hasMany: boolean }) {
  const { isWide } = useWindowClass();
  const goToSignIn = useGoToSignIn();
  if (waiting.isPending) return <ApprovalsLoading />;
  if (waiting.isError) {
    return (
      <QueryErrorState
        error={waiting.error}
        onRetry={() => void waiting.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your approvals" }}
        notFound={{ title: "Approvals open with your wedding" }}
      />
    );
  }
  const hasWaiting = waiting.items.length > 0;
  return (
    <Stack gap={isWide ? 5 : 3.5}>
      {hasWaiting ? <WaitingCards items={yoursFirst(waiting.items)} hasMany={hasMany} /> : null}
      <LoadMore
        hasMore={waiting.hasMore}
        loading={waiting.isLoadingMore}
        failed={waiting.loadMoreError}
        onLoadMore={waiting.loadMore}
        testID="approvals-load-more"
      />
      {/* On a phone what is decided is a page away while something still waits. */}
      {isWide || !hasWaiting ? <DecidedList title="Already decided" hasMany={hasMany} /> : null}
      <Text tone="muted" className="text-md">
        A “yes” in chat doesn’t count until you tap it here, so nothing is booked or built by
        mistake.
      </Text>
    </Stack>
  );
}

/** Over the list, for a family whose one wedding takes no answer just now. */
function StopNote({ items }: Pick<CardsProps, "items">) {
  const stopOf = useWeddingStops();
  const stops = items.map(({ wedding }) => stopOf(wedding.id));
  const [first = null] = stops;
  return <WeddingStopNote stop={stops.every((stop) => stop !== null) ? first : null} />;
}

export interface ApprovalsScreenProps {
  /** The family has more than one wedding, so each card says which it is for. */
  readonly hasMany: boolean;
  readonly tabBar?: ReactNode;
}

/**
 * CP-35 (App-Approvals, Portal-Approvals): what AMPM asked the family to decide, the soonest answer first,
 * and what they have decided. Everyone on the wedding reads it; those who approve for it are asked for their
 * yes (D-317).
 *
 *   <ApprovalsScreen hasMany={weddings.length > 1} tabBar={<AppTabBar />} />
 */
export function ApprovalsScreen({ hasMany, tabBar }: ApprovalsScreenProps) {
  const { isWide } = useWindowClass();
  const waiting = useClientApprovals({ state: "waiting" });
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<Header waiting={waiting} />}
      testID="approvals-screen"
    >
      {isWide ? null : <Progress />}
      <StopNote items={waiting.items} />
      <ApprovalsBody waiting={waiting} hasMany={hasMany} />
    </Screen>
  );
}
