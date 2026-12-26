import { use, type ReactNode } from "react";
import type { Href } from "expo-router";

import { useMe, type ReportResult } from "@ampm/api-client";
import { MAX_REPORT_ROWS } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";
import { Callout, EmptyState, QueryErrorState, Stack, type DataTableColumn } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { WEDDING_NOT_FOUND } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import type { StaffAreaKey } from "@/navigation/staff-area.types";
import { hasStaffArea } from "@/navigation/staff-areas";
import { TeamLookContext } from "@/navigation/team-look";

import { REPORT_NAMES } from "./report-names";
import { ReportTable } from "./report-table";

export interface ReportBodyProps<Row, Summary> {
  readonly report: WeddingReport;
  readonly result: ReportResult<Row, Summary>;
  /** How many things the report is about: with none, it says so and draws nothing. */
  readonly total: (summary: Summary) => number;
  readonly columns: readonly DataTableColumn<Row>[];
  readonly keyOf: (row: Row) => string;
  /** The whole row as a screen reader says it. */
  readonly wordsOf: (row: Row) => string;
  readonly hrefOf: (row: Row) => Href;
  /** The area a row opens in: without it, the rows are only read. */
  readonly opensIn: StaffAreaKey;
  /** Amounts no client sees: the table stands in the panel that says so. */
  readonly isInternal?: boolean | undefined;
  /** What all the rows come to. */
  readonly children: (summary: Summary) => ReactNode;
}

const CUT_SHORT = `It stops at the first ${MAX_REPORT_ROWS.toLocaleString("en-IN")} rows, and the numbers count only those. Choose fewer weddings or days to see the rest.`;

/**
 * One report: what it comes to, then every row, with what stands there while it loads, when it can't be read, and
 * when there is nothing in it.
 *
 *   <ReportBody report="weddings" result={useProgressReport(filters)} columns={COLUMNS} …>
 *     {(summary) => <ReportSummary view={PROGRESS_VIEW} summary={summary} testID="report-summary" />}
 *   </ReportBody>
 */
export function ReportBody<Row, Summary>(props: ReportBodyProps<Row, Summary>) {
  const { report, result, total, opensIn, children, ...table } = props;
  const goToSignIn = useGoToSignIn();
  const me = useMe().data;
  const isNewLook = use(TeamLookContext) !== null;
  if (result.isError) {
    return (
      <QueryErrorState
        error={result.error}
        onRetry={result.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the report" }}
        notFound={WEDDING_NOT_FOUND}
      />
    );
  }
  if (result.summary === null) return <TableLoading testID="report-loading" />;
  if (total(result.summary) === 0) {
    return <EmptyState title={REPORT_NAMES[report].none} testID="report-empty" />;
  }
  return (
    <Stack gap={isNewLook ? 8 : 4.5} testID={`report-${report}`}>
      {result.truncated ? (
        <Callout kind="info" title="This isn’t all of it" testID="report-cut-short">
          {CUT_SHORT}
        </Callout>
      ) : null}
      {children(result.summary)}
      <ReportTable
        {...table}
        names={REPORT_NAMES[report]}
        result={result}
        isOpened={me !== undefined && hasStaffArea(me, opensIn)}
      />
    </Stack>
  );
}
