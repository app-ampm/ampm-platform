import { useReconciliationItems } from "@ampm/api-client";
import type { ReconciliationItemStatus, ReconciliationItemView } from "@ampm/core";
import {
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Stack,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { TableLoading } from "../hotels-admin/table-card";
import type { ReconciliationAsk } from "./reconciliation-filters";
import {
  inAmpmWords,
  inBankWords,
  itemReference,
  itemSummary,
  itemTitle,
  itemTone,
  itemWhen,
  kindLabel,
} from "./reconciliation.format";

const EMPTY_COPY: Record<ReconciliationItemStatus, { title: string; description: string }> = {
  open: {
    title: "Everything matches",
    description: "Every payment that reached the bank is in AMPM.",
  },
  resolved: { title: "Nothing sorted yet", description: "What you mark as sorted shows here." },
  cleared: {
    title: "Nothing has cleared yet",
    description: "A payment that reaches the bank late shows here once it does.",
  },
};

interface RowsProps {
  readonly items: readonly ReconciliationItemView[];
  readonly onOpen: (item: ReconciliationItemView) => void;
}

const COLUMNS: readonly DataTableColumn<ReconciliationItemView>[] = [
  {
    key: "whose",
    header: "Whose",
    width: 170,
    grow: true,
    render: (item) => (
      <Stack testID={`recon-item-${item.id}`}>
        <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
          {itemTitle(item)}
        </Text>
        <Text tone="muted" className="text-sm" numberOfLines={2}>
          {itemReference(item)}
        </Text>
      </Stack>
    ),
  },
  {
    key: "bank",
    header: "Sent to the bank",
    width: 155,
    render: (item) => <Text className="text-md tabular-nums">{inBankWords(item) ?? "—"}</Text>,
  },
  {
    key: "ampm",
    header: "In AMPM",
    width: 150,
    render: (item) => (
      <Text className="text-md tabular-nums" numberOfLines={2}>
        {inAmpmWords(item) ?? "—"}
      </Text>
    ),
  },
  {
    key: "status",
    header: "What’s wrong",
    width: 180,
    render: (item) => (
      <Stack>
        <StatusMark label={kindLabel(item.kind)} tone={itemTone(item)} />
        <Text tone="muted" className="text-sm" numberOfLines={2}>
          {itemWhen(item)}
        </Text>
      </Stack>
    ),
  },
];

/** Each row opens the sheet that sorts it. */
function ItemsTable({ items, onOpen }: RowsProps) {
  return (
    <TablePanel>
      <DataTable
        columns={COLUMNS}
        rows={items}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={itemSummary}
        testID="recon-table"
      />
    </TablePanel>
  );
}

export interface ReconciliationItemsProps {
  readonly ask: ReconciliationAsk;
  readonly onOpen: (item: ReconciliationItemView) => void;
}

/**
 * The payments that don't agree with the bank, each opening the sheet that sorts it. They stand in the page's
 * `InternalPanel`, since the amounts are finance figures.
 *
 *   <ReconciliationItems ask={ask} onOpen={open} />
 */
export function ReconciliationItems({ ask, onOpen }: ReconciliationItemsProps) {
  const goToSignIn = useGoToSignIn();
  const kind = ask.kind === "all" ? undefined : ask.kind;
  const items = useReconciliationItems({ status: ask.status, kind });
  if (items.isPending) return <TableLoading testID="recon-items-loading" />;
  if (items.isError) {
    return (
      <QueryErrorState
        error={items.error}
        onRetry={items.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to check the payments" }}
      />
    );
  }
  if (items.items.length === 0) {
    return <EmptyState {...EMPTY_COPY[ask.status]} testID="recon-empty" />;
  }
  return (
    <Stack gap={4}>
      <ItemsTable items={items.items} onOpen={onOpen} />
      <LoadMore
        hasMore={items.hasMore}
        loading={items.isLoadingMore}
        failed={items.loadMoreError}
        onLoadMore={items.loadMore}
        testID="recon-load-more"
      />
    </Stack>
  );
}
