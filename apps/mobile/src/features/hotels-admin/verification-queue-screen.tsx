import { use, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useStaffAccess,
  useVerificationQueue,
  type VerificationQueueFilters,
  type VerificationQueueResult,
} from "@ampm/api-client";
import type { VerificationQueueItem } from "@ampm/core";
import {
  Columns,
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { useGapBesideTable } from "@/components/table-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { QueueFirstCard } from "./queue-first-card";
import { QueuePhoneList } from "./queue-phone-list";
import { RecordVerificationsSheet, type RecordTarget } from "./record-verifications-sheet";
import { TableCard, TableLoading } from "./table-card";
import { VerificationQueueFilterRow } from "./verification-queue-filters";
import { useQueueColumns } from "./verification-queue.columns";
import {
  hotelQueueRows,
  queueNote,
  queueRowSummary,
  queueTitle,
} from "./verification-queue.format";

/** Nothing waits: the default list says the window, Show all says none was ever recorded. */
function QueueEmpty({
  isAll,
  dueSoonDays,
}: {
  readonly isAll: boolean;
  readonly dueSoonDays: number | undefined;
}) {
  if (isAll) {
    return (
      <EmptyState
        title="No checks yet"
        description="Each time the team checks a hotel, it shows here."
        testID="queue-none"
      />
    );
  }
  return (
    <EmptyState
      icon="check-circle"
      title="Nothing is old"
      description={`Nothing turns old within ${dueSoonDays ?? 30} days either.`}
      testID="queue-clear"
    />
  );
}

interface BodyProps {
  readonly queue: VerificationQueueResult;
  readonly isAll: boolean;
  readonly canRecord: boolean;
  readonly onPress: (item: VerificationQueueItem) => void;
}

/** The rows, with the hotel to start with beside them for the roles that record checks. */
function QueueBody({ queue, isAll, canRecord, onPress }: BodyProps) {
  const columns = useQueueColumns();
  const gap = useGapBesideTable();
  const isNewLook = use(TeamLookContext) !== null;
  const isWide = useLayoutAt("md");
  const goToSignIn = useGoToSignIn();
  if (queue.isPending) return <TableLoading testID="queue-loading" />;
  if (queue.isError) {
    return <QueryErrorState error={queue.error} onRetry={queue.refetch} onSignIn={goToSignIn} />;
  }
  const [first] = queue.items;
  if (!first) return <QueueEmpty isAll={isAll} dueSoonDays={queue.dueSoonDays} />;
  return (
    <Columns ratios={[2.3, 1]} gap={gap} align="start">
      <Stack key="main" gap={4}>
        {isNewLook && !isWide ? (
          <QueuePhoneList items={queue.items} onPress={onPress} />
        ) : (
          <TableCard testID="queue-table">
            <DataTable
              columns={columns}
              rows={queue.items}
              keyExtractor={(item) => item.id}
              onRowPress={onPress}
              rowAccessibilityLabel={queueRowSummary}
            />
          </TableCard>
        )}
        <LoadMore
          hasMore={queue.hasMore}
          loading={queue.isLoadingMore}
          failed={queue.loadMoreError}
          onLoadMore={queue.loadMore}
          testID="queue-load-more"
        />
      </Stack>
      {canRecord && !isAll ? (
        <QueueFirstCard
          key="side"
          first={first}
          items={queue.items}
          onCheck={() => onPress(first)}
        />
      ) : null}
    </Columns>
  );
}

/** What the page holds as its title, and the way back while the menu's Hotels list is folded away. */
function QueueHeader({
  queue,
  isAll,
}: {
  readonly queue: VerificationQueueResult;
  readonly isAll: boolean;
}) {
  const goBack = useBackTo("/hotels-admin");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const count = queue.isPending || queue.isError ? null : queue.items.length;
  return (
    <ScreenHeader
      title={queueTitle({ count, hasMore: queue.hasMore, isAll })}
      subtitle={queueNote(isAll, queue.dueSoonDays)}
      onBack={isListed ? undefined : goBack}
      backLabel="Back to hotels"
    />
  );
}

export interface VerificationQueueScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * What needs checking again across the hotels (Admin-Checks, TW-24; D-235): each active hotel's details
 * that are old or soon will be, the oldest first, filtered by destination and by what is checked, or every
 * check with Show all. A row opens the record sheet for its hotel, where several things are marked at
 * once, for the roles that record (HT, SA); for anyone else it opens the hotel. Gated server-side.
 *
 *   <VerificationQueueScreen tabBar={<AppTabBar />} />
 */
export function VerificationQueueScreen({ tabBar }: VerificationQueueScreenProps) {
  const router = useRouter();
  const [filters, setFilters] = useState<VerificationQueueFilters>({});
  const [target, setTarget] = useState<RecordTarget | null>(null);
  const queue = useVerificationQueue(filters);
  const canRecord = useStaffAccess().can("hotels.verifications.create");
  const isAll = filters.all === "true";
  const openHotel = (hotelId: string): void => {
    setTarget(null);
    router.push({ pathname: "/hotels-admin/[hotelId]", params: { hotelId } });
  };
  const onPress = (item: VerificationQueueItem): void => {
    if (!canRecord) return openHotel(item.hotelId);
    setTarget({ hotelId: item.hotelId, hotelName: item.hotelName, group: item.fieldGroup });
  };
  return (
    <Screen width="wide" tabBar={tabBar} header={<QueueHeader queue={queue} isAll={isAll} />}>
      <Stack gap={4.5}>
        <VerificationQueueFilterRow filters={filters} onChange={setFilters} />
        <QueueBody queue={queue} isAll={isAll} canRecord={canRecord} onPress={onPress} />
      </Stack>
      <RecordVerificationsSheet
        target={target}
        queued={hotelQueueRows(queue.items, target?.hotelId ?? "")}
        onClose={() => setTarget(null)}
        onOpenHotel={openHotel}
      />
    </Screen>
  );
}
