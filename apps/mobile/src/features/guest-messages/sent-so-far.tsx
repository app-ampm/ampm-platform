import { useMemo } from "react";
import { View } from "react-native";

import { useGuestBatches } from "@ampm/api-client";
import { formatNearDay, type GuestBatch } from "@ampm/core";
import {
  Button,
  DataTable,
  LoadMore,
  Row,
  Section,
  SectionError,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { guestLinksHref } from "@/features/guest-links/guest-links.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useRoomForAllColumns } from "@/features/hotels-admin/use-room-for-all-columns";
import { usePageLink } from "@/navigation/use-page-link";

import {
  batchChip,
  batchName,
  batchWhen,
  CHANNEL_WORDS,
  failedWords,
  homesWords,
  openedWords,
  sentBatchHref,
} from "./guest-messages.format";
import { SendAgain } from "./send-again";

type Column = DataTableColumn<GuestBatch>;

interface ColumnsGiven {
  readonly projectId: string;
  readonly now: Date;
  readonly canSend: boolean;
  /** Whether the day has a column of its own; it stands under the name where the table is narrow. */
  readonly hasDays: boolean;
}

interface CellProps extends Omit<ColumnsGiven, "hasDays"> {
  readonly batch: GuestBatch;
}

/** What went out whole but for some that did not arrive: there is nothing left of it but to send those again. */
const isToRetry = ({ state, counts }: GuestBatch): boolean => state === "done" && counts.failed > 0;

/** Where it is, or the way to send again what did not arrive. */
function StateCell({ batch, projectId, now, canSend }: CellProps) {
  return canSend && isToRetry(batch) ? (
    <SendAgain projectId={projectId} batch={batch} look="row" />
  ) : (
    <StatusMark {...batchChip(batch, now)} />
  );
}

interface NameCellProps {
  readonly batch: GuestBatch;
  /** The day it went, or goes. */
  readonly day?: string | undefined;
}

/** What went, and under it the way it went. */
const NameCell = ({ batch, day }: NameCellProps) => (
  <View>
    <Text weight="semibold" tone="primary">
      {batchName(batch)}
    </Text>
    <Text tone="muted" className="text-sm">
      {[CHANNEL_WORDS[batch.channel], day].filter(Boolean).join(", ")}
    </Text>
  </View>
);

const daysColumn = (now: Date): Column => ({
  key: "when",
  header: "When",
  width: 124,
  render: ({ sendAt }) => <Text className="text-md">{formatNearDay(sendAt, now)}</Text>,
});

const columnsOf = ({ projectId, now, canSend, hasDays }: ColumnsGiven): readonly Column[] => [
  {
    key: "batch",
    header: "What",
    width: 120,
    grow: true,
    render: (batch) => (
      <NameCell batch={batch} day={hasDays ? undefined : formatNearDay(batch.sendAt, now)} />
    ),
  },
  ...(hasDays ? [daysColumn(now)] : []),
  {
    key: "homes",
    header: "Homes",
    width: 78,
    render: ({ counts }) => <Text className="tabular-nums">{counts.homes}</Text>,
  },
  {
    key: "opened",
    header: "Opened",
    width: 88,
    render: ({ counts }) => <Text className="tabular-nums">{counts.opened ?? "—"}</Text>,
  },
  {
    key: "state",
    header: "Where it is",
    width: 144,
    holdsControl: (batch) => canSend && isToRetry(batch),
    render: (batch) => <StateCell {...{ batch, projectId, now, canSend }} />,
  },
];

/** What a row says when it is read aloud. */
const batchSpoken = (batch: GuestBatch, now: Date): string =>
  [
    batchName(batch),
    batchWhen(batch, now),
    homesWords(batch.counts.homes),
    openedWords(batch.counts),
    isToRetry(batch) ? failedWords(batch.counts.failed) : batchChip(batch, now).label,
  ]
    .filter(Boolean)
    .join(", ");

interface BatchesProps {
  readonly projectId: string;
  readonly batches: ReturnType<typeof useGuestBatches>;
}

/** How many of them did not arrive, and the way to those. */
function DidNotArrive({ projectId, batches }: BatchesProps) {
  const link = usePageLink();
  const failed = batches.items.reduce((sum, { counts }) => sum + counts.failed, 0);
  if (failed === 0) return null;
  return (
    <Row gap={3} wrap testID="sent-failed">
      <Text className="text-md">{`${failedWords(failed)}.`}</Text>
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

function BatchTable({ projectId, batches }: BatchesProps) {
  const link = usePageLink();
  const { messages } = useGuestPermissions();
  const { canSend } = messages;
  const now = useMemo(() => new Date(), []);
  const hasDays = useRoomForAllColumns();
  const columns = useMemo(
    () => columnsOf({ projectId, now, canSend, hasDays }),
    [projectId, now, canSend, hasDays],
  );
  return (
    <>
      <TablePanel>
        <DataTable
          columns={columns}
          rows={batches.items}
          keyExtractor={({ id }) => id}
          rowLink={({ id }) => link(sentBatchHref(projectId, id))}
          rowAccessibilityLabel={(batch) => batchSpoken(batch, now)}
        />
      </TablePanel>
      <DidNotArrive projectId={projectId} batches={batches} />
      <LoadMore
        hasMore={batches.hasMore}
        loading={batches.isLoadingMore}
        failed={batches.loadMoreError}
        onLoadMore={batches.loadMore}
        fullWidth={false}
        testID="sent-load-more"
      />
    </>
  );
}

const TITLE = "Sent so far";

export interface SentSoFarProps {
  readonly projectId: string;
  /** One invitation's batches alone, and nothing while it has none; every one of the wedding's when it is left out. */
  readonly invitationId?: string | undefined;
}

/**
 * What the guests were sent (ASendInvites, "Sent so far"): each batch with whom it went to, how and when, how many homes
 * and how many opened it, and the way to send again what did not arrive. A row opens the batch.
 *
 *   <SentSoFar projectId={wedding.id} />
 */
export function SentSoFar({ projectId, invitationId }: SentSoFarProps) {
  const { messages } = useGuestPermissions();
  const batches = useGuestBatches(projectId, invitationId, { enabled: messages.canRead });
  if (!messages.canRead) return null;
  if (batches.isError) {
    return <SectionError title={TITLE} error={batches.error} onRetry={batches.refetch} />;
  }
  const isEmpty = !batches.isPending && batches.items.length === 0;
  // On an invitation's own page nothing holds its place, since most have nothing to show here.
  if (invitationId && (batches.isPending || isEmpty)) return null;
  return (
    <Section title={TITLE} testID="sent-so-far">
      {batches.isPending ? <TableLoading testID="sent-loading" /> : null}
      {isEmpty ? <Text tone="muted">Nothing has gone to the guests yet.</Text> : null}
      {batches.items.length > 0 ? <BatchTable projectId={projectId} batches={batches} /> : null}
    </Section>
  );
}
