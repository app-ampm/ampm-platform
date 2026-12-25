import { useAnswerReport, type ReportFilters } from "@ampm/api-client";
import { formatShortDay, indiaDay, type AnswerReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { approvalKind } from "@/features/approvals/approvals.format";
import { weddingApprovalsHref } from "@/features/weddings/weddings.format";

import { ReportBody } from "./report-body";
import { answerRowChip, tookText } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { ANSWERS_VIEW } from "./report-views";
import { TwoLineCell } from "./two-line-cell";

const askedDay = ({ askedAt }: AnswerReportRow): string =>
  formatShortDay(indiaDay(new Date(askedAt)), new Date());

const askedText = (row: AnswerReportRow): string => `${askedDay(row)}, by ${row.askedBy}`;

const COLUMNS: readonly DataTableColumn<AnswerReportRow>[] = [
  {
    key: "what",
    header: "What we asked",
    width: 210,
    grow: true,
    render: ({ title, recordType, wedding }) => (
      <TwoLineCell title={title} detail={`${approvalKind(recordType)}, ${wedding.name}`} />
    ),
  },
  {
    key: "asked",
    header: "Asked",
    width: 170,
    render: (row) => <Text>{askedText(row)}</Text>,
  },
  {
    key: "by",
    header: "Answer by",
    width: 110,
    render: ({ answerBy }) => (
      <Text className="tabular-nums">{formatShortDay(answerBy, new Date())}</Text>
    ),
  },
  {
    key: "status",
    header: "Now",
    width: 180,
    render: (row) => <StatusMark {...answerRowChip(row)} />,
  },
  { key: "took", header: "Took them", width: 140, render: (row) => <Text>{tookText(row)}</Text> },
];

function wordsOf(row: AnswerReportRow): string {
  const { title, recordType, wedding, answerBy, daysTaken } = row;
  return [
    title,
    `${approvalKind(recordType)} for ${wedding.name}`,
    `asked ${askedText(row)}`,
    `answer by ${formatShortDay(answerBy, new Date())}`,
    answerRowChip(row).label,
    daysTaken === null ? null : `took them ${tookText(row).toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * What the families were asked and when they answered (TW-83, §5.16 "Wedding progress, deadlines, approval status").
 *
 *   <AnswersReport filters={{ state: "late" }} />
 */
export function AnswersReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="answers"
      result={useAnswerReport(filters)}
      total={ANSWERS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ id }) => id}
      wordsOf={wordsOf}
      hrefOf={({ wedding }) => weddingApprovalsHref(wedding.id)}
      opensIn="weddings"
    >
      {(summary) => <ReportSummary view={ANSWERS_VIEW} summary={summary} testID="report-summary" />}
    </ReportBody>
  );
}
