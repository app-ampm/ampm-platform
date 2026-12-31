import { useClosingReport, type ReportFilters } from "@ampm/api-client";
import type { ClosingFinanceRow, ClosingReportAnswer, ClosingReportRow } from "@ampm/core";
import type { DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { closingHref } from "@/features/closing/closing.format";
import { weddingDays, weddingHref } from "@/features/weddings/weddings.format";

import { OwnFigure, Words } from "./cells";
import { ClosingLeft } from "./closing-left";
import { accountRowChip, closingText, hasLeft, incidentsText, leftText } from "./day-rows";
import { ReportBody } from "./report-body";
import { ReportSummary } from "./report-summary";
import { CLOSING_VIEW } from "./report-views";
import { WeddingCell } from "./wedding-cell";

type Row = ClosingReportRow | ClosingFinanceRow;

const lateText = ({ lateTasks }: Row): string => (lateTasks === 0 ? "None" : String(lateTasks));
const keptText = (row: Row): string => leftText(hasLeft(row) ? row.left : null);

const COLUMNS: readonly DataTableColumn<Row>[] = [
  {
    key: "wedding",
    header: "Wedding",
    width: 150,
    grow: true,
    render: ({ wedding }) => <WeddingCell wedding={wedding} />,
  },
  { key: "lead", header: "Run by", width: 110, render: ({ lead }) => <Words>{lead}</Words> },
  {
    key: "tasks",
    header: "Tasks late",
    width: 100,
    render: (row) => <Words>{lateText(row)}</Words>,
  },
  {
    key: "incidents",
    header: "Incidents",
    width: 120,
    render: (row) => <Words>{incidentsText(row)}</Words>,
  },
  {
    key: "closing",
    header: "Closing",
    width: 120,
    render: (row) => <Words>{closingText(row)}</Words>,
  },
  {
    key: "account",
    header: "Final account",
    width: 135,
    render: (row) => <StatusMark {...accountRowChip(row)} />,
  },
];

/** What a wedding left, for Finance and the Super Admin, whose answer holds it. */
const WITH_LEFT: readonly DataTableColumn<Row>[] = [
  ...COLUMNS,
  {
    key: "left",
    header: "We keep",
    width: 135,
    align: "end",
    internal: true,
    render: (row) => <OwnFigure>{keptText(row)}</OwnFigure>,
  },
];

const wordsOf = (row: Row): string =>
  [
    row.wedding.name,
    weddingDays(row.wedding),
    `run by ${row.lead}`,
    `tasks late: ${lateText(row)}`,
    `incidents: ${incidentsText(row)}`,
    `closing: ${closingText(row)}`,
    `final account: ${accountRowChip(row).label}`,
    hasLeft(row) && row.left ? `we keep ${keptText(row)}` : null,
  ]
    .filter(Boolean)
    .join(", ");

const leftOfAll = (summary: ClosingReportAnswer["summary"] | null) =>
  summary !== null && "left" in summary ? summary.left : undefined;

/**
 * What is still open on the weddings (TW-83, §5.16 "Overdue tasks, incidents, final reconciliation, closure report",
 * D-430). Finance and the Super Admin are sent what each left as well, in a column and a panel that carry the lock.
 *
 *   <ClosingReport filters={{ weddings: "all" }} />
 */
export function ClosingReport({ filters }: { readonly filters: ReportFilters }) {
  const result = useClosingReport(filters);
  const isWithLeft = leftOfAll(result.summary) !== undefined;
  return (
    <ReportBody
      report="closing"
      result={result}
      total={CLOSING_VIEW.total}
      columns={isWithLeft ? WITH_LEFT : COLUMNS}
      keyOf={({ wedding }) => wedding.id}
      wordsOf={wordsOf}
      hrefOf={({ wedding, closing }) =>
        closing ? closingHref(wedding.id) : weddingHref(wedding.id)
      }
      opensIn="weddings"
    >
      {(summary) => (
        <>
          <ReportSummary view={CLOSING_VIEW} summary={summary} testID="report-summary" />
          <ClosingLeft left={leftOfAll(summary) ?? null} />
        </>
      )}
    </ReportBody>
  );
}
