import { use, type ReactNode } from "react";
import type { Href } from "expo-router";

import type { CursorListResult } from "@ampm/api-client";
import { DataTable, InternalPanel, LoadMore, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { Panel } from "@/components/panel";
import { TablePanel } from "@/components/table-panel";
import { TeamLookContext } from "@/navigation/team-look";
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

interface RowsPartProps {
  readonly title: string;
  readonly isInternal?: boolean;
  readonly children: ReactNode;
}

/** What the rows stand on: a card, and the page itself in the team's new look. */
function RowsPart({ title, isInternal = false, children }: RowsPartProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const Part = isNewLook ? ListPart : Panel;
  return (
    <Part title={title} testID="report-rows">
      {isInternal ? (
        <InternalPanel look={isNewLook ? "page" : "box"}>{children}</InternalPanel>
      ) : (
        children
      )}
    </Part>
  );
}

/**
 * A report's rows, fifty at a time, each opening what it is about.
 *
 *   <ReportTable names={REPORT_NAMES.answers} result={result} columns={COLUMNS} isOpened … />
 */
export function ReportTable<Row>(props: ReportTableProps<Row>) {
  const { names, result, columns, keyOf, wordsOf, hrefOf, isOpened, isInternal = false } = props;
  const link = usePageLink();
  const isNewLook = use(TeamLookContext) !== null;
  if (result.items.length === 0) {
    return (
      <RowsPart title={names.rows}>
        <Text tone="muted">{`${names.none}.`}</Text>
      </RowsPart>
    );
  }
  const table = (
    <DataTable
      className={isInternal || isNewLook ? undefined : "md:-mx-3"}
      // Six columns run past a tablet held upright, where the last ones would be out of sight.
      stackBelow="lg"
      columns={columns}
      rows={result.items}
      keyExtractor={keyOf}
      rowLink={isOpened ? (row) => link(hrefOf(row)) : undefined}
      rowAccessibilityLabel={wordsOf}
      testID="report-table"
    />
  );
  return (
    <RowsPart title={names.rows} isInternal={isInternal}>
      <Stack gap={4}>
        {isNewLook ? <TablePanel stackBelow="lg">{table}</TablePanel> : table}
        <LoadMore
          hasMore={result.hasMore}
          loading={result.isLoadingMore}
          failed={result.loadMoreError}
          onLoadMore={result.loadMore}
          testID="report-more"
        />
      </Stack>
    </RowsPart>
  );
}
