import { useMemo } from "react";
import { View } from "react-native";

import { useGuestBatches } from "@ampm/api-client";
import type { GuestBatch } from "@ampm/core";
import {
  Button,
  DataTable,
  LoadMore,
  ProgressBar,
  Row,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { guestLinksHref } from "@/features/guest-links/guest-links.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import {
  batchChip,
  batchName,
  batchWhen,
  failedWords,
  homesWords,
  openedShare,
  percentWords,
  sentBatchHref,
} from "./guest-messages.format";

type Column = DataTableColumn<GuestBatch>;

/** How much of it was opened, as a bar and its figure; a dash where nothing says so. */
function OpenedCell({ counts, invitation }: GuestBatch) {
  const share = openedShare(counts);
  if (share === null) return <Text tone="muted">—</Text>;
  return (
    <Row gap={2.5}>
      <ProgressBar value={share} label={`Opened, ${invitation.title}`} className="w-20 shrink" />
      <Text weight="bold" className="tabular-nums">
        {percentWords(share)}
      </Text>
    </Row>
  );
}

const columnsAt = (now: Date): readonly Column[] => [
  {
    key: "batch",
    header: "Batch",
    width: 170,
    grow: true,
    render: (batch) => (
      <View>
        <Text weight="extrabold">{batchName(batch)}</Text>
        <Text tone="muted" className="text-md">
          {batchWhen(batch, now)}
        </Text>
      </View>
    ),
  },
  {
    key: "homes",
    header: "Sent to",
    width: 100,
    render: ({ counts }) => (
      <Text weight="bold" className="tabular-nums">
        {homesWords(counts.homes)}
      </Text>
    ),
  },
  {
    key: "opened",
    header: "Opened",
    width: 150,
    render: (batch) => <OpenedCell {...batch} />,
  },
  {
    key: "state",
    header: "Where it is",
    width: 180,
    render: (batch) => <StatusChip {...batchChip(batch, now)} size="sm" />,
  },
];

/** What a row says when it is read aloud. */
function batchSpoken(batch: GuestBatch, now: Date): string {
  const share = openedShare(batch.counts);
  return [
    batchName(batch),
    batchWhen(batch, now),
    homesWords(batch.counts.homes),
    share === null ? null : `${percentWords(share)} opened`,
    batchChip(batch, now).label,
  ]
    .filter(Boolean)
    .join(", ");
}

/** How many of them did not arrive, and the way to those. */
function DidNotArrive({
  projectId,
  batches,
}: {
  readonly projectId: string;
  readonly batches: readonly GuestBatch[];
}) {
  const link = usePageLink();
  const failed = batches.reduce((sum, { counts }) => sum + counts.failed, 0);
  if (failed === 0) return null;
  return (
    <Row gap={3} wrap testID="sent-failed">
      <Text weight="bold">{failedWords(failed)}</Text>
      <Button
        variant="link"
        size="sm"
        {...link(guestLinksHref(projectId, "failed"))}
        accessibilityLabel="See them: the messages that didn’t arrive"
        testID="sent-failed-see"
      >
        See them
      </Button>
    </Row>
  );
}

interface BatchTableProps {
  readonly projectId: string;
  readonly batches: ReturnType<typeof useGuestBatches>;
}

function BatchTable({ projectId, batches }: BatchTableProps) {
  const link = usePageLink();
  const now = useMemo(() => new Date(), []);
  const columns = useMemo(() => columnsAt(now), [now]);
  return (
    <Stack gap={3}>
      <DataTable
        columns={columns}
        rows={batches.items}
        keyExtractor={({ id }) => id}
        rowLink={({ id }) => link(sentBatchHref(projectId, id))}
        rowAccessibilityLabel={(batch) => batchSpoken(batch, now)}
      />
      <DidNotArrive projectId={projectId} batches={batches.items} />
      <LoadMore
        hasMore={batches.hasMore}
        loading={batches.isLoadingMore}
        failed={batches.loadMoreError}
        onLoadMore={batches.loadMore}
        fullWidth={false}
        testID="sent-load-more"
      />
    </Stack>
  );
}

export interface SentSoFarProps {
  readonly projectId: string;
  /** One invitation's batches alone, and nothing while it has none; every one of the wedding's when it is left out. */
  readonly invitationId?: string | undefined;
}

/**
 * What the guests were sent (Admin-Invitations, "Sent so far"): each batch with whom it went to, how, how many homes
 * and how much of it was opened. A row opens the batch.
 *
 *   <SentSoFar projectId={wedding.id} />
 */
export function SentSoFar({ projectId, invitationId }: SentSoFarProps) {
  const { messages } = useGuestPermissions();
  const batches = useGuestBatches(projectId, invitationId, { enabled: messages.canRead });
  if (!messages.canRead) return null;
  if (batches.isPending) {
    // On an invitation's own page nothing holds its place, since most have nothing to show here.
    return invitationId ? null : (
      <Skeleton className="h-56 w-full rounded-3xl" testID="sent-loading" />
    );
  }
  if (batches.isError) {
    return <SectionError title="Sent so far" error={batches.error} onRetry={batches.refetch} />;
  }
  const isEmpty = batches.items.length === 0;
  if (isEmpty && invitationId) return null;
  return (
    <Panel title="Sent so far" testID="sent-so-far">
      {isEmpty ? (
        <Text tone="muted">Nothing has gone to the guests yet.</Text>
      ) : (
        <BatchTable projectId={projectId} batches={batches} />
      )}
    </Panel>
  );
}
