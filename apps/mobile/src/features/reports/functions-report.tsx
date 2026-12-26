import { useFunctionReport, type ReportFilters } from "@ampm/api-client";
import type { FunctionReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { functionWhenWords } from "@/features/guests/headcount.format";
import { readinessLook } from "@/features/wedding-readiness/readiness.format";
import { weddingReadinessHref, weddingRunOfShowHref } from "@/features/weddings/weddings.format";

import { beganText, checksText, crewText, cuesText } from "./day-rows";
import { ReportBody } from "./report-body";
import { ReportSummary } from "./report-summary";
import { FUNCTIONS_VIEW } from "./report-views";
import { TwoLineCell } from "./two-line-cell";

const text = (key: string, header: string, width: number, of: (row: FunctionReportRow) => string) =>
  ({
    key,
    header,
    width,
    render: (row) => <Text className="tabular-nums">{of(row)}</Text>,
  }) satisfies DataTableColumn<FunctionReportRow>;

const COLUMNS: readonly DataTableColumn<FunctionReportRow>[] = [
  {
    key: "function",
    header: "Function",
    width: 180,
    grow: true,
    render: ({ name, wedding }) => <TwoLineCell title={name} detail={wedding.name} />,
  },
  text("when", "When", 150, functionWhenWords),
  {
    key: "readiness",
    header: "Now",
    width: 140,
    render: ({ readiness }) => <StatusMark {...readinessLook(readiness)} />,
  },
  text("checks", "Checks", 125, checksText),
  text("cues", "Cues", 110, cuesText),
  text("crew", "Crew has", 160, crewText),
  text("began", "Began", 130, beganText),
];

const wordsOf = (row: FunctionReportRow): string =>
  [
    row.name,
    row.wedding.name,
    functionWhenWords(row),
    readinessLook(row.readiness).label,
    `checks: ${checksText(row)}`,
    `cues: ${cuesText(row)}`,
    `crew has: ${crewText(row)}`,
    row.minutesLate === null ? null : `began: ${beganText(row)}`,
  ]
    .filter(Boolean)
    .join(", ");

/** Its checks while it is to come, its run of show once it has begun. */
const hrefOf = ({ wedding, readiness }: FunctionReportRow) =>
  readiness === "live" || readiness === "completed"
    ? weddingRunOfShowHref(wedding.id)
    : weddingReadinessHref(wedding.id);

/**
 * How the functions of the weddings are prepared and run (TW-83, §5.16 "Function schedules, run-of-show, production
 * readiness", D-430): counts alone, each row opening the page that holds the rest.
 *
 *   <FunctionsReport filters={{ weddings: "current" }} />
 */
export function FunctionsReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="functions"
      result={useFunctionReport(filters)}
      total={FUNCTIONS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ id }) => id}
      wordsOf={wordsOf}
      hrefOf={hrefOf}
      opensIn="weddings"
    >
      {(summary) => (
        <ReportSummary view={FUNCTIONS_VIEW} summary={summary} testID="report-summary" />
      )}
    </ReportBody>
  );
}
