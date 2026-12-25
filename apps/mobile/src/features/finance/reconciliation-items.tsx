import { use } from "react";

import { useReconciliationItems } from "@ampm/api-client";
import type { ReconciliationItemStatus, ReconciliationItemView } from "@ampm/core";
import {
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext } from "@/navigation/team-look";

import type { ReconciliationAsk } from "./reconciliation-filters";
import { ReconciliationItemRow } from "./reconciliation-item-row";
import {
  inAmpmWords,
  inBankWords,
  itemAmounts,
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
    width: 180,
    grow: true,
    render: (item) => (
      <Stack>
        <Text weight="bold" numberOfLines={2}>
          {itemTitle(item)}
        </Text>
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {itemReference(item)}
        </Text>
      </Stack>
    ),
  },
  {
    key: "bank",
    header: "Sent to the bank",
    width: 155,
    render: (item) => <Text className="tabular-nums">{inBankWords(item) ?? "—"}</Text>,
  },
  {
    key: "ampm",
    header: "In AMPM",
    width: 150,
    render: (item) => (
      <Text className="tabular-nums" numberOfLines={2}>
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
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {itemWhen(item)}
        </Text>
      </Stack>
    ),
  },
];

/** The team's new look: a table at a desk, short rows on a phone, each opening the sheet that sorts it. */
function PageRows({ items, onOpen }: RowsProps) {
  const isWide = useLayoutAt("md");
  if (isWide) {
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
  return (
    <RowList>
      {items.map((item, index) => (
        <PhoneRow
          key={item.id}
          title={itemTitle(item)}
          detail={itemAmounts(item)}
          standing={`${kindLabel(item.kind)}. ${itemWhen(item)}`}
          isAlert={itemTone(item) === "danger"}
          press={{ onPress: () => onOpen(item) }}
          label={itemSummary(item)}
          isFirst={index === 0}
          testID={`recon-item-${item.id}`}
        />
      ))}
    </RowList>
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
  const isNewLook = use(TeamLookContext) !== null;
  const kind = ask.kind === "all" ? undefined : ask.kind;
  const items = useReconciliationItems({ status: ask.status, kind });
  if (items.isPending) return <Skeleton className="h-40 w-full" testID="recon-items-loading" />;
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
    return (
      <Stack className={isNewLook ? "pt-2" : undefined}>
        <EmptyState {...EMPTY_COPY[ask.status]} testID="recon-empty" />
      </Stack>
    );
  }
  return (
    <Stack gap={isNewLook ? 4 : 2}>
      {isNewLook ? (
        <PageRows items={items.items} onOpen={onOpen} />
      ) : (
        items.items.map((item) => (
          <ReconciliationItemRow key={item.id} item={item} onOpen={onOpen} />
        ))
      )}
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
