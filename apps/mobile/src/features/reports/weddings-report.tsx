import { useProgressReport, type ReportFilters } from "@ampm/api-client";
import type { ProgressReportRow } from "@ampm/core";
import type { DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { weddingDays, weddingHref, weddingStatus } from "@/features/weddings/weddings.format";

import { Words } from "./cells";
import { ReportBody } from "./report-body";
import { nextText, nextWords, openText } from "./report-rows";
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
  { key: "lead", header: "Run by", width: 120, render: ({ lead }) => <Words>{lead}</Words> },
  {
    key: "status",
    header: "Now",
    width: 140,
    render: ({ wedding }) => <StatusMark {...weddingStatus(wedding.status)} />,
  },
  { key: "tasks", header: "Tasks", width: 120, render: (row) => <Words>{tasksText(row)}</Words> },
  {
    key: "family",
    header: "Family",
    width: 125,
    render: (row) => <Words>{familyText(row)}</Words>,
  },
  {
    key: "next",
    header: "Next",
    width: 170,
    render: (row) => <Words>{nextText(row, new Date())}</Words>,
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
    `next: ${nextWords(row, new Date())}`,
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
