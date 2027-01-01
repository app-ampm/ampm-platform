import type { ReactNode } from "react";
import { View } from "react-native";

import { useClientApprovalCounts, useClientApprovals } from "@ampm/api-client";
import { decidedCount, type ClientApproval } from "@ampm/core";
import {
  Button,
  LoadMore,
  ProgressBar,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { approvalsLine, approvalsTitle, yoursFirst } from "./approvals.format";
import { DecidedList } from "./decided-list";
import { useReaderId } from "./use-reader-id";
import { WaitingHero, WaitingRow, WaitingShown, WaitingSideRow } from "./waiting-approval";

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

/** How many of all they were asked are decided, on a phone, with the way to those. */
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

interface WaitingListProps {
  /** The reader's own first, each the soonest first. */
  readonly items: readonly ClientApproval[];
  readonly hasMany: boolean;
}

/** On a phone and a tablet the soonest large, and the rest as rows under it. */
function WaitingStack({ items, hasMany }: WaitingListProps) {
  const isWide = useLayoutAt("md");
  const stopOf = useWeddingStops();
  const [first, ...rest] = items.map((approval) => ({
    approval,
    hasMany,
    stop: stopOf(approval.wedding.id),
  }));
  if (!first) return null;
  const First = isWide ? WaitingShown : WaitingHero;
  return (
    <>
      <First key={first.approval.id} {...first} />
      {rest.length > 0 ? (
        <RowList>
          {rest.map((each) => (
            <WaitingRow key={each.approval.id} {...each} />
          ))}
        </RowList>
      ) : null}
    </>
  );
}

function ApprovalsLoading() {
  return (
    <Stack gap={4} testID="approvals-loading">
      <Skeleton className="h-80 w-full rounded-md" />
      <Skeleton className="h-24 w-full rounded-md" />
    </Stack>
  );
}

const DECIDED = "Already decided";

const ChatNote = () => (
  <Text tone="muted" className="text-md">
    A “yes” in chat doesn’t count until you tap it here, so nothing is booked or built by mistake.
  </Text>
);

/** At a desk (AApprovals): everything asked and answered at the left, and the soonest of it large at the right. */
function DeskApprovals({ items, hasMany, more }: WaitingListProps & { readonly more: ReactNode }) {
  const stopOf = useWeddingStops();
  const [first] = items;
  if (!first) return null;
  return (
    <View className="flex-row items-start gap-8">
      <View className="w-96 shrink-0 gap-9">
        <View className="gap-1.5">
          {items.map((approval) => (
            <WaitingSideRow
              key={approval.id}
              {...{ approval, hasMany }}
              stop={stopOf(approval.wedding.id)}
              isShown={approval.id === first.id}
            />
          ))}
          {more}
        </View>
        <DecidedList title={DECIDED} hasMany={hasMany} isBeside />
        <ChatNote />
      </View>
      <View className="min-w-0 flex-1">
        <WaitingShown approval={first} hasMany={hasMany} stop={stopOf(first.wedding.id)} />
      </View>
    </View>
  );
}

function ApprovalsBody({ waiting, hasMany }: { waiting: Waiting; hasMany: boolean }) {
  const isWide = useLayoutAt("md");
  const isDesk = useLayoutAt("lg");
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
  const items = yoursFirst(waiting.items);
  const hasWaiting = items.length > 0;
  const more = (
    <LoadMore
      hasMore={waiting.hasMore}
      loading={waiting.isLoadingMore}
      failed={waiting.loadMoreError}
      onLoadMore={waiting.loadMore}
      testID="approvals-load-more"
    />
  );
  if (isDesk && hasWaiting) return <DeskApprovals {...{ items, hasMany, more }} />;
  return (
    <Stack gap={isWide ? 9 : 6}>
      <WaitingStack items={items} hasMany={hasMany} />
      {more}
      {/* On a phone what is decided is a page away while something still waits. */}
      {isWide || !hasWaiting ? <DecidedList title={DECIDED} hasMany={hasMany} /> : null}
      <ChatNote />
    </Stack>
  );
}

/** Over the list, for a family whose one wedding takes no answer just now. */
function StopNote({ items }: Pick<WaitingListProps, "items">) {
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
 * CP-35 (AApprovals): what AMPM asked the family to decide, the soonest answer first,
 * and what they have decided. Everyone on the wedding reads it; those who approve for it are asked for their
 * yes (D-317).
 *
 *   <ApprovalsScreen hasMany={weddings.length > 1} tabBar={<AppTabBar />} />
 */
export function ApprovalsScreen({ hasMany, tabBar }: ApprovalsScreenProps) {
  const isWide = useLayoutAt("md");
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
