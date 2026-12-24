import type { Href } from "expo-router";

import type { CursorListResult } from "@ampm/api-client";
import { DataTable, InternalPanel, LoadMore, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import type { ReportName } from "./report-names";

export interface ReportTableProps<Row> {
  readonly names: ReportName;
  readonly result: CursorListResult<Row>;
  readonly columns: readonly DataTableColumn<Row>[];
  readonly keyOf: (row: Row) => string;
  readonly wordsOf: (row: Row) => string;
  readonly hrefOf: (row: Row) => Href;
  /** Whether the pages the rows are about are open to the person. */
  readonly isOpened: boolean;
  readonly isInternal?: boolean | undefined;
}

/**
 * A report's rows, fifty at a time, each opening what it is about.
 *
 *   <ReportTable names={REPORT_NAMES.answers} result={result} columns={COLUMNS} isOpened … />
 */
export function ReportTable<Row>(props: ReportTableProps<Row>) {
  const { names, result, columns, keyOf, wordsOf, hrefOf, isOpened, isInternal = false } = props;
  const link = usePageLink();
  const rows = (
    <Stack gap={4}>
      <DataTable
        className={isInternal ? undefined : "md:-mx-3"}
        // Six columns run past a tablet held upright, where the last ones would be out of sight.
        stackBelow="lg"
        columns={columns}
        rows={result.items}
        keyExtractor={keyOf}
        rowLink={isOpened ? (row) => link(hrefOf(row)) : undefined}
        rowAccessibilityLabel={wordsOf}
        testID="report-table"
      />
      <LoadMore
        hasMore={result.hasMore}
        loading={result.isLoadingMore}
        failed={result.loadMoreError}
        onLoadMore={result.loadMore}
        testID="report-more"
      />
    </Stack>
  );
  if (result.items.length === 0) {
    return (
      <Panel title={names.rows} testID="report-rows">
        <Text tone="muted">{`${names.none}.`}</Text>
      </Panel>
    );
  }
  return (
    <Panel title={names.rows} testID="report-rows">
      {isInternal ? <InternalPanel>{rows}</InternalPanel> : rows}
    </Panel>
  );
}
