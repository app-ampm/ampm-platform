import { useGuestReport, type ReportFilters } from "@ampm/api-client";
import type { GuestReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { functionWhenWords, headcountHref } from "@/features/guests/headcount.format";

import { ReportBody } from "./report-body";
import { comingText, platesText, toAnswerText } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { GUESTS_VIEW } from "./report-views";
import { TwoLineCell } from "./two-line-cell";

const COLUMNS: readonly DataTableColumn<GuestReportRow>[] = [
  {
    key: "function",
    header: "Function",
    width: 190,
    grow: true,
    render: ({ name, wedding }) => <TwoLineCell title={name} detail={wedding.name} />,
  },
  {
    key: "when",
    header: "When",
    width: 180,
    render: (row) => <Text className="tabular-nums">{functionWhenWords(row)}</Text>,
  },
  {
    key: "coming",
    header: "Coming",
    width: 120,
    render: (row) => <Text className="tabular-nums">{comingText(row)}</Text>,
  },
  {
    key: "waiting",
    header: "To answer",
    width: 120,
    render: (row) => <Text className="tabular-nums">{toAnswerText(row)}</Text>,
  },
  {
    key: "plates",
    header: "Food",
    width: 220,
    render: (row) => <Text className="tabular-nums">{platesText(row)}</Text>,
  },
  {
    key: "children",
    header: "Children",
    width: 100,
    render: ({ children }) => <Text className="tabular-nums">{children}</Text>,
  },
];

const wordsOf = (row: GuestReportRow): string =>
  [
    row.name,
    row.wedding.name,
    functionWhenWords(row),
    `${comingText(row)} coming`,
    `to answer: ${toAnswerText(row)}`,
    row.coming > 0 ? platesText(row) : null,
    `children: ${row.children}`,
  ]
    .filter(Boolean)
    .join(", ");

/**
 * How the guests of the weddings answered, function by function (TW-83, §5.16 "RSVP progress and function attendance",
 * D-377): numbers alone, and nobody's name. Each opens its wedding's headcount.
 *
 *   <GuestsReport filters={{ weddings: "current" }} />
 */
export function GuestsReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="guests"
      result={useGuestReport(filters)}
      total={GUESTS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ id }) => id}
      wordsOf={wordsOf}
      hrefOf={({ wedding }) => headcountHref(wedding.id)}
      opensIn="guests"
    >
      {(summary) => <ReportSummary view={GUESTS_VIEW} summary={summary} testID="report-summary" />}
    </ReportBody>
  );
}
