import type { ComponentType } from "react";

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
import { Grid } from "@ampm/ui";

import { FunnelCard } from "./funnel-card";
import { MarginsCard } from "./margins-card";
import { ReportCard } from "./report-card";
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

interface SummaryCardProps<Row, Summary> {
  readonly report: WeddingReport;
  readonly result: ReportResult<Row, Summary>;
  readonly view: ReportView<Summary>;
}

/** The card of a report its sums are enough for. */
function SummaryCard<Row, Summary>({ report, result, view }: SummaryCardProps<Row, Summary>) {
  return (
    <ReportCard report={report} result={result} total={view.total}>
      {(summary, open, testID) => (
        <ReportSummary view={view} summary={summary} trailing={open} testID={testID} />
      )}
    </ReportCard>
  );
}

const Progress = () => (
  <SummaryCard report="weddings" result={useProgressReport()} view={PROGRESS_VIEW} />
);
const Answers = () => (
  <SummaryCard report="answers" result={useAnswerReport()} view={ANSWERS_VIEW} />
);
const Guests = () => <SummaryCard report="guests" result={useGuestReport()} view={GUESTS_VIEW} />;
const Budgets = () => (
  <SummaryCard report="budgets" result={useBudgetReport()} view={BUDGETS_VIEW} />
);
const Vendors = () => (
  <SummaryCard report="vendors" result={useVendorReport()} view={VENDORS_VIEW} />
);
const Functions = () => (
  <SummaryCard report="functions" result={useFunctionReport()} view={FUNCTIONS_VIEW} />
);
const Closing = () => (
  <SummaryCard report="closing" result={useClosingReport()} view={CLOSING_VIEW} />
);
const HotelRequests = () => (
  <SummaryCard
    report="hotel-requests"
    result={useHotelRequestReport()}
    view={HOTEL_REQUESTS_VIEW}
  />
);
function Margins() {
  const result = useMarginReport();
  return (
    <ReportCard report="margins" result={result} total={({ weddings }) => weddings}>
      {(summary, open) => <MarginsCard summary={summary} rows={result.items} trailing={open} />}
    </ReportCard>
  );
}

const CARDS: Readonly<Record<WeddingReport, ComponentType>> = {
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

export interface ReportCardsProps {
  /** The reports the person may run: a card for one they may not would only be refused. */
  readonly runs: readonly WeddingReport[];
  readonly runsFunnel: boolean;
}

/**
 * A card for each report the person has, two beside each other at a desk (Admin-Reports).
 *
 *   <ReportCards runs={runs} runsFunnel={runsFunnel} />
 */
export function ReportCards({ runs, runsFunnel }: ReportCardsProps) {
  return (
    <Grid columns={{ base: 1, md: 1, lg: 2 }} testID="report-cards">
      {runsFunnel ? <FunnelCard /> : null}
      {runs.map((report) => {
        const Card = CARDS[report];
        return <Card key={report} />;
      })}
    </Grid>
  );
}
