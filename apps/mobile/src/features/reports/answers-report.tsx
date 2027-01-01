import { useAnswerReport, type ReportFilters } from "@ampm/api-client";
import { formatNearDay, formatShortDay, indiaDay, type AnswerReportRow } from "@ampm/core";
import type { DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { approvalKind } from "@/features/approvals/approvals.format";
import { weddingApprovalsHref } from "@/features/weddings/weddings.format";

import { TwoLineCell, Words } from "./cells";
import { ReportBody } from "./report-body";
import { answerRowChip, tookText } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { ANSWERS_VIEW } from "./report-views";

const askedOn = ({ askedAt }: AnswerReportRow): string => indiaDay(new Date(askedAt));

const askedText = (row: AnswerReportRow): string =>
  `${formatShortDay(askedOn(row), new Date())}, by ${row.askedBy}`;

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
    render: (row) => <Words>{askedText(row)}</Words>,
  },
  {
    key: "by",
    header: "Answer by",
    width: 120,
    render: ({ answerBy }) => <Words>{formatShortDay(answerBy, new Date())}</Words>,
  },
  {
    key: "status",
    header: "Now",
    width: 180,
    render: (row) => <StatusMark {...answerRowChip(row)} />,
  },
  { key: "took", header: "Took them", width: 140, render: (row) => <Words>{tookText(row)}</Words> },
];

function wordsOf(row: AnswerReportRow): string {
  const { title, recordType, wedding, askedBy, answerBy, daysTaken } = row;
  const now = new Date();
  return [
    title,
    `${approvalKind(recordType)} for ${wedding.name}`,
    `asked ${formatNearDay(askedOn(row), now)}, by ${askedBy}`,
    `answer by ${formatNearDay(answerBy, now)}`,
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
