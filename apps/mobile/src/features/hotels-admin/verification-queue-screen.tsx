import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useStaffAccess,
  useVerificationQueue,
  type VerificationQueueFilters,
  type VerificationQueueResult,
} from "@ampm/api-client";
import type { VerificationQueueItem } from "@ampm/core";
import {
  Card,
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RecordVerificationsSheet, type RecordTarget } from "./record-verifications-sheet";
import { VERIFICATION_QUEUE_COLUMNS } from "./verification-queue.columns";
import { hotelQueueRows, queueRowSummary } from "./verification-queue.format";
import { VerificationQueueFilterRow } from "./verification-queue-filters";

function QueueLoading() {
  return (
    <Stack gap={2} testID="queue-loading">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </Stack>
  );
}

/** Nothing to re-check: the default list says the window, Show all says none recorded. */
function QueueEmpty({
  all,
  dueSoonDays,
}: {
  readonly all: boolean;
  readonly dueSoonDays?: number;
}) {
  if (all) {
    return (
      <EmptyState
        icon="check-circle"
        title="No verifications yet"
        description="Verifications recorded for active hotels appear here."
        testID="queue-none"
      />
    );
  }
  return (
    <EmptyState
      icon="check-circle"
      title="Nothing to re-check"
      description={`No field group is stale or due within ${dueSoonDays ?? 30} days.`}
      testID="queue-clear"
    />
  );
}

interface BodyProps {
  readonly queue: VerificationQueueResult;
  readonly all: boolean;
  readonly onPress: (item: VerificationQueueItem) => void;
}

function QueueBody({ queue, all, onPress }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (queue.isPending) return <QueueLoading />;
  if (queue.isError) {
    return <QueryErrorState error={queue.error} onRetry={queue.refetch} onSignIn={goToSignIn} />;
  }
  if (queue.items.length === 0) return <QueueEmpty all={all} dueSoonDays={queue.dueSoonDays} />;
  return (
    <Stack gap={4}>
      <Card padding="sm" className="lg:px-6" testID="queue-table">
        <DataTable
          columns={VERIFICATION_QUEUE_COLUMNS}
          rows={queue.items}
          keyExtractor={(item) => item.id}
          onRowPress={onPress}
          rowAccessibilityLabel={queueRowSummary}
        />
      </Card>
      <LoadMore
        hasMore={queue.hasMore}
        loading={queue.isLoadingMore}
        failed={queue.loadMoreError}
        onLoadMore={queue.loadMore}
        testID="queue-load-more"
      />
    </Stack>
  );
}

/** What the list shows, in a line under the filters. */
function QueueNote({ all, dueSoonDays }: { readonly all: boolean; readonly dueSoonDays?: number }) {
  return (
    <Text variant="bodySmall" tone="muted" testID="queue-note">
      {all
        ? "Every field group's latest verification for active hotels, soonest due first."
        : `Field groups of active hotels that are stale or due within ${dueSoonDays ?? 30} days, soonest first.`}
    </Text>
  );
}

function QueueHeader() {
  const router = useRouter();
  return (
    <ScreenHeader
      eyebrow="Hotels"
      title="Verification queue"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/hotels-admin"))}
      backLabel="Back to the hotel catalogue"
    />
  );
}

export interface VerificationQueueScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * What needs re-checking across hotels (TW-24; D-235): each active hotel's field groups that are stale or
 * due soon, soonest first, filtered by destination and field group, or every group with Show all. A row
 * opens the record sheet for its hotel, where several groups are recorded at once, for the roles that
 * record (HT, SA); for anyone else it opens the hotel. Gated server-side.
 *
 *   <VerificationQueueScreen tabBar={<AppTabBar />} />
 */
export function VerificationQueueScreen({ tabBar }: VerificationQueueScreenProps) {
  const router = useRouter();
  const [filters, setFilters] = useState<VerificationQueueFilters>({});
  const [target, setTarget] = useState<RecordTarget | null>(null);
  const queue = useVerificationQueue(filters);
  const canRecord = useStaffAccess().can("hotels.verifications.create");
  const all = filters.all === "true";
  const openHotel = (hotelId: string): void => {
    setTarget(null);
    router.push({ pathname: "/hotels-admin/[hotelId]", params: { hotelId } });
  };
  const onPress = (item: VerificationQueueItem): void => {
    if (!canRecord) return openHotel(item.hotelId);
    setTarget({ hotelId: item.hotelId, hotelName: item.hotelName, group: item.fieldGroup });
  };
  return (
    <Screen width="wide" tabBar={tabBar} header={<QueueHeader />}>
      <Stack gap={4}>
        <VerificationQueueFilterRow filters={filters} onChange={setFilters} />
        <QueueNote all={all} dueSoonDays={queue.dueSoonDays} />
        <QueueBody queue={queue} all={all} onPress={onPress} />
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
