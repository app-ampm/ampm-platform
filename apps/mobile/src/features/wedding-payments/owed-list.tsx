import type { ReactNode } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { PaymentsView, PaymentsViews } from "@ampm/core";
import {
  DataTable,
  FilterChip,
  LoadMore,
  Row,
  SectionError,
  Skeleton,
  Stack,
  Text,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { countIn, OWED_VIEWS } from "./owed.format";

export interface OwedListProps<Item> {
  /** What the list is of, in a failure's title. */
  readonly title: string;
  readonly view: PaymentsView;
  readonly onView: (view: PaymentsView) => void;
  readonly views: PaymentsViews | undefined;
  readonly list: CursorListResult<Item>;
  readonly columns: readonly DataTableColumn<Item>[];
  readonly linkTo: (item: Item) => PageLink;
  readonly summaryOf: (item: Item) => string;
  /** What an empty view says. */
  readonly none: string;
  readonly testID: string;
}

function Rows<Item extends { readonly id: string }>(props: OwedListProps<Item>): ReactNode {
  const { title, list, columns, linkTo, summaryOf, none, testID } = props;
  if (list.isPending) return <Skeleton className="h-24 w-full" testID={`${testID}-loading`} />;
  if (list.isError) return <SectionError title={title} error={list.error} onRetry={list.refetch} />;
  if (list.items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <Stack gap={4}>
      <DataTable
        className="md:-mx-3"
        columns={columns}
        rows={list.items}
        keyExtractor={({ id }) => id}
        rowLink={linkTo}
        rowAccessibilityLabel={summaryOf}
        testID={`${testID}-table`}
      />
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

/**
 * One of the two lists of what is owed over every wedding: chips for late, soon, later and paid, each with how
 * many it holds, over a table whose rows open what they are about.
 *
 *   <OwedList title="From clients" view={view} onView={setView} views={views} list={list} columns={columns} … />
 */
export function OwedList<Item extends { readonly id: string }>(props: OwedListProps<Item>) {
  const { view, onView, views, testID } = props;
  return (
    <Stack gap={3.5} testID={testID}>
      <Row gap={2} wrap>
        {OWED_VIEWS.map((option) => (
          <FilterChip
            key={option.view}
            label={option.label}
            count={countIn(views, option.view)}
            selected={view === option.view}
            onPress={() => onView(option.view)}
            testID={`${testID}-${option.view}`}
          />
        ))}
      </Row>
      <Rows {...props} />
    </Stack>
  );
}
