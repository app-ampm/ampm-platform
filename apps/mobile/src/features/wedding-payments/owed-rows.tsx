import type { CursorListResult } from "@ampm/api-client";
import {
  ListItem,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import type { OwedEnd } from "./owed.format";

/** What a row says of one payment: whose it is, what for and how much, and where it stands. */
export interface OwedRow {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  /** The invoice's number, once there is one. */
  readonly number: string | undefined;
  readonly end: OwedEnd;
  /** The page it opens. */
  readonly link: PageLink;
  /** The whole row, as it is read out. */
  readonly spoken: string;
}

function RowEnd({ mark, note }: OwedEnd) {
  return (
    <Stack align="end">
      <StatusMark {...mark} />
      {note ? (
        <Text tone="muted" className="text-right text-xs">
          {note}
        </Text>
      ) : null}
    </Stack>
  );
}

export interface OwedRowsProps<Item> {
  readonly list: CursorListResult<Item>;
  readonly rowOf: (item: Item) => OwedRow;
  /** What stands there with nothing in it. */
  readonly none: string;
  readonly testID: string;
}

/**
 * Payments one under another (ADue): who, for what and how much, and at the end how late it is or the day it is due.
 * Each opens its own page.
 *
 *   <OwedRows list={late} rowOf={rowOf} none="No family is late." testID="owed-milestones-late" />
 */
export function OwedRows<Item>({ list, rowOf, none, testID }: OwedRowsProps<Item>) {
  if (list.isPending) {
    return <Skeleton className="h-17 w-full rounded-md" testID={`${testID}-loading`} />;
  }
  if (list.isError) return <QueryErrorState error={list.error} onRetry={list.refetch} />;
  if (list.items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <Stack gap={4} testID={testID}>
      <RowList>
        {list.items.map((item) => {
          const { id, title, detail, number, end, link, spoken } = rowOf(item);
          return (
            <ListItem
              key={id}
              tone="plain"
              title={title}
              titleLines={2}
              subtitle={detail}
              meta={number}
              trailing={<RowEnd {...end} />}
              showChevron
              {...link}
              accessibilityLabel={spoken}
              testID={`owed-row-${id}`}
            />
          );
        })}
      </RowList>
      <LoadMore
        hasMore={list.hasMore}
        loading={list.isLoadingMore}
        failed={list.loadMoreError}
        onLoadMore={list.loadMore}
        testID={`${testID}-more`}
      />
    </Stack>
  );
}
