import type { ComponentType, ReactNode } from "react";

import {
  useAnswerReport,
  useBudgetReport,
  useClosingReport,
  useFunctionReport,
  useGuestReport,
  useHotelRequestReport,
  useMarginReport,
  useProgressReport,
  useVendorReport,
  type ReportResult,
} from "@ampm/api-client";
import type { WeddingReport } from "@ampm/policy";

import { DrawnReport } from "./drawn-report";
import { MarginsLeast } from "./margins-least";
import { marginFinding } from "./report-findings";
import { REPORT_NAMES, reportHref } from "./report-names";
import { ReportOpen } from "./report-open";
import { ReportRow } from "./report-row";
import type { ReportState } from "./report-state";
import { ReportSummary } from "./report-summary";
import {
  ANSWERS_VIEW,
  BUDGETS_VIEW,
  CLOSING_VIEW,
  FUNCTIONS_VIEW,
  GUESTS_VIEW,
  HOTEL_REQUESTS_VIEW,
  PROGRESS_VIEW,
  VENDORS_VIEW,
  type ReportView,
} from "./report-views";

/* One report on the page of all of them (AReports): drawn at the left, or a row among the others. */

interface PlaceProps {
  /** Drawn, with its numbers as bars; else a row that says what they show. */
  readonly isDrawn: boolean;
}

interface FoundProps<Row, Summary> extends PlaceProps {
  readonly report: WeddingReport;
  readonly result: ReportResult<Row, Summary>;
  readonly view: Pick<ReportView<Summary>, "total" | "finding">;
  /** Its part of the page where it is drawn, once there is something in it. */
  readonly children: (summary: Summary, open: ReactNode, testID: string) => ReactNode;
}

function Found<Row, Summary>(props: FoundProps<Row, Summary>) {
  const { report, result, view, isDrawn, children } = props;
  const { summary } = result;
  const { title, none } = REPORT_NAMES[report];
  const state: ReportState = {
    title,
    none,
    href: reportHref(report),
    error: result.error,
    onRetry: result.refetch,
    isLoading: summary === null,
    isEmpty: summary !== null && view.total(summary) === 0,
    testID: `report-card-${report}`,
  };
  if (!isDrawn) {
    return <ReportRow {...state} finding={summary === null ? null : view.finding(summary)} />;
  }
  const open = <ReportOpen title={title} href={state.href} testID={`report-open-${report}`} />;
  return (
    <DrawnReport {...state} open={open}>
      {summary === null ? null : children(summary, open, state.testID)}
    </DrawnReport>
  );
}

interface SummedProps<Row, Summary> extends PlaceProps {
  readonly report: WeddingReport;
  readonly result: ReportResult<Row, Summary>;
  readonly view: ReportView<Summary>;
}

/** A report its sums are enough for. */
function Summed<Row, Summary>({ view, ...found }: SummedProps<Row, Summary>) {
  return (
    <Found {...found} view={view}>
      {(summary, open, testID) => (
        <ReportSummary view={view} summary={summary} trailing={open} testID={testID} />
      )}
    </Found>
  );
}

const Progress = (place: PlaceProps) => (
  <Summed {...place} report="weddings" result={useProgressReport()} view={PROGRESS_VIEW} />
);
const Answers = (place: PlaceProps) => (
  <Summed {...place} report="answers" result={useAnswerReport()} view={ANSWERS_VIEW} />
);
const Guests = (place: PlaceProps) => (
  <Summed {...place} report="guests" result={useGuestReport()} view={GUESTS_VIEW} />
);
const Budgets = (place: PlaceProps) => (
  <Summed {...place} report="budgets" result={useBudgetReport()} view={BUDGETS_VIEW} />
);
const Vendors = (place: PlaceProps) => (
  <Summed {...place} report="vendors" result={useVendorReport()} view={VENDORS_VIEW} />
);
const Functions = (place: PlaceProps) => (
  <Summed {...place} report="functions" result={useFunctionReport()} view={FUNCTIONS_VIEW} />
);
const Closing = (place: PlaceProps) => (
  <Summed {...place} report="closing" result={useClosingReport()} view={CLOSING_VIEW} />
);
const HotelRequests = (place: PlaceProps) => (
  <Summed
    {...place}
    report="hotel-requests"
    result={useHotelRequestReport()}
    view={HOTEL_REQUESTS_VIEW}
  />
);
function Margins(place: PlaceProps) {
  const result = useMarginReport();
  return (
    <Found
      {...place}
      report="margins"
      result={result}
      view={{ total: ({ weddings }) => weddings, finding: marginFinding }}
    >
      {(summary, open, testID) => (
        <MarginsLeast summary={summary} rows={result.items} trailing={open} testID={testID} />
      )}
    </Found>
  );
}

const PLACES: Readonly<Record<WeddingReport, ComponentType<PlaceProps>>> = {
  weddings: Progress,
  answers: Answers,
  guests: Guests,
  budgets: Budgets,
  margins: Margins,
  vendors: Vendors,
  functions: Functions,
  closing: Closing,
  "hotel-requests": HotelRequests,
};

/**
 * One report over the weddings, drawn or as a row. It is only asked for where it stands, so nobody is refused one.
 *
 *   <ReportPlace report="budgets" isDrawn={false} />
 */
export function ReportPlace({ report, isDrawn }: PlaceProps & { readonly report: WeddingReport }) {
  const Place = PLACES[report];
  return <Place isDrawn={isDrawn} />;
}
