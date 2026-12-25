import { useProgressReport, type ReportFilters } from "@ampm/api-client";
import type { ProgressReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { weddingDays, weddingHref, weddingStatus } from "@/features/weddings/weddings.format";

import { ReportBody } from "./report-body";
import { nextText, openText } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { PROGRESS_VIEW } from "./report-views";
import { WeddingCell } from "./wedding-cell";

const tasksText = ({ tasks }: ProgressReportRow): string =>
  openText(tasks.open, tasks.late, "None open");
const familyText = ({ answers }: ProgressReportRow): string =>
  openText(answers.waiting, answers.late, "Nothing");

const COLUMNS: readonly DataTableColumn<ProgressReportRow>[] = [
  {
    key: "wedding",
    header: "Wedding",
    width: 170,
    grow: true,
    render: ({ wedding }) => <WeddingCell wedding={wedding} />,
  },
  { key: "lead", header: "Run by", width: 120, render: ({ lead }) => <Text>{lead}</Text> },
  {
    key: "status",
    header: "Now",
    width: 140,
    render: ({ wedding }) => <StatusMark {...weddingStatus(wedding.status)} />,
  },
  { key: "tasks", header: "Tasks", width: 120, render: (row) => <Text>{tasksText(row)}</Text> },
  {
    key: "family",
    header: "Family",
    width: 125,
    render: (row) => <Text>{familyText(row)}</Text>,
  },
  {
    key: "next",
    header: "Next",
    width: 170,
    render: (row) => <Text numberOfLines={2}>{nextText(row, new Date())}</Text>,
  },
];

const wordsOf = (row: ProgressReportRow): string =>
  [
    row.wedding.name,
    weddingDays(row.wedding),
    `run by ${row.lead}`,
    weddingStatus(row.wedding.status).label,
    `tasks: ${tasksText(row)}`,
    `with the family: ${familyText(row)}`,
    `next: ${nextText(row, new Date())}`,
  ].join(", ");

/**
 * How each wedding is coming along (TW-83, §5.16 "Wedding progress, deadlines, approval status").
 *
 *   <WeddingsReport filters={{ weddings: "current" }} />
 */
export function WeddingsReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="weddings"
      result={useProgressReport(filters)}
      total={PROGRESS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ wedding }) => wedding.id}
      wordsOf={wordsOf}
      hrefOf={({ wedding }) => weddingHref(wedding.id)}
      opensIn="weddings"
    >
      {(summary) => (
        <ReportSummary view={PROGRESS_VIEW} summary={summary} testID="report-summary" />
      )}
    </ReportBody>
  );
}
