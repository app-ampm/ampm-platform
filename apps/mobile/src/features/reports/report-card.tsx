import type { ReactNode } from "react";

import type { ReportResult } from "@ampm/api-client";
import type { WeddingReport } from "@ampm/policy";

import { ReportCardFrame } from "./report-card-frame";
import { REPORT_NAMES, reportHref } from "./report-names";
import { ReportOpen } from "./report-open";

export interface ReportCardProps<Row, Summary> {
  readonly report: WeddingReport;
  readonly result: ReportResult<Row, Summary>;
  /** How many things it is about. */
  readonly total: (summary: Summary) => number;
  /** Its card once there is something in it, with the button that opens the whole report. */
  readonly children: (summary: Summary, open: ReactNode, testID: string) => ReactNode;
}

/**
 * The card of one report over the weddings, with the way to the whole of it.
 *
 *   <ReportCard report="margins" result={result} total={({ weddings }) => weddings}>
 *     {(summary, open) => <MarginsCard summary={summary} rows={result.items} trailing={open} />}
 *   </ReportCard>
 */
export function ReportCard<Row, Summary>({
  report,
  result,
  total,
  children,
}: ReportCardProps<Row, Summary>) {
  const { summary } = result;
  const { title, none } = REPORT_NAMES[report];
  const testID = `report-card-${report}`;
  const open = (
    <ReportOpen title={title} href={reportHref(report)} testID={`report-open-${report}`} />
  );
  return (
    <ReportCardFrame
      title={title}
      none={none}
      error={result.error}
      onRetry={result.refetch}
      isLoading={summary === null}
      isEmpty={summary !== null && total(summary) === 0}
      open={open}
      testID={testID}
    >
      {summary === null ? null : children(summary, open, testID)}
    </ReportCardFrame>
  );
}
