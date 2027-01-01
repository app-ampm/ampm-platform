import type { VerificationQueueResult } from "@ampm/api-client";
import { EmptyState, LoadMore, QueryErrorState, Section, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { PageFigures } from "@/components/page-figures";
import { useGoToSignIn } from "@/navigation/sign-in";

import { QueueFirstCard } from "./queue-first-card";
import { QueueRows } from "./queue-rows";
import { TableLoading } from "./table-card";
import { hotelsToCheck, queueFigures, type HotelToCheck } from "./verification-queue.format";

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

export interface QueueBodyProps {
  readonly queue: VerificationQueueResult;
  readonly isAll: boolean;
  /** Whether the reader records checks: the hotel to start with is for them. */
  readonly canRecord: boolean;
  readonly onPress: (row: HotelToCheck) => void;
}

function QueueLoaded({ queue, isAll, canRecord, onPress }: QueueBodyProps) {
  const { dueSoonDays, items } = queue;
  const rows = hotelsToCheck(items, { now: new Date(), isAll, dueSoonDays });
  const [first] = rows;
  return (
    <PageColumns
      look="close"
      ratio={1.3}
      main={
        <Section
          title={isAll ? "Every check" : "Call these first"}
          lead={isAll ? "The first to turn old is on top." : "The oldest come first."}
        >
          <Stack gap={4}>
            <QueueRows rows={rows} onPress={onPress} />
            <LoadMore
              hasMore={queue.hasMore}
              loading={queue.isLoadingMore}
              failed={queue.loadMoreError}
              onLoadMore={queue.loadMore}
              testID="queue-load-more"
            />
          </Stack>
        </Section>
      }
      side={
        first && canRecord && !isAll ? (
          <QueueFirstCard first={first} onCheck={() => onPress(first)} />
        ) : null
      }
    />
  );
}

/** The page under its filters: the figures, the hotels to ring and, for who records checks, the first of them on ivory. */
export function QueueBody(props: QueueBodyProps) {
  const { queue, isAll } = props;
  const goToSignIn = useGoToSignIn();
  if (queue.isPending) return <TableLoading testID="queue-loading" />;
  if (queue.isError) {
    return <QueryErrorState error={queue.error} onRetry={queue.refetch} onSignIn={goToSignIn} />;
  }
  if (queue.items.length === 0) return <QueueEmpty isAll={isAll} dueSoonDays={queue.dueSoonDays} />;
  return (
    <Stack gap={9}>
      {isAll ? null : <PageFigures figures={queueFigures(queue)} testID="queue-figures" />}
      <QueueLoaded {...props} />
    </Stack>
  );
}
