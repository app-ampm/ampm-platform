import {
  clientAmount,
  formatAmount,
  formatShortAmount,
  type AnswerReport,
  type BudgetReport,
  type ClosingReport,
  type FunctionReport,
  type GuestReport,
  type HotelRequestReport,
  type MarginReport,
  type MarginReportRow,
  type ProgressReport,
  type VendorReport,
} from "@ampm/core";

import type { Bar } from "@/components/bars";
import { percentText } from "@/features/wedding-budget/budget.format";

import { closingFinding, closingNote, functionsFinding, functionsNote } from "./day-findings";
import {
  answersFinding,
  answersGiven,
  answersNote,
  budgetFinding,
  budgetNote,
  guestsFinding,
  guestsNote,
  hotelRequestsFinding,
  hotelRequestsNote,
  progressFinding,
  progressNote,
  vendorsFinding,
  vendorsNote,
} from "./report-findings";

/* How each report's sums are drawn (Admin-Reports, D-342), the same on the page of all of them and on its own. */

/** What a report's numbers come to: the finding, its bars, and a note under them. */
export interface ReportView<Summary> {
  /** How many things it is about; with none there is nothing to find. */
  readonly total: (summary: Summary) => number;
  readonly finding: (summary: Summary) => string;
  readonly bars: (summary: Summary) => readonly Bar[];
  /** The bars are amounts, which take more room than counts. */
  readonly hasLongValues?: boolean;
  readonly note: (summary: Summary) => string | null;
}

type Figure = readonly [key: string, label: string, value: number];

const shareOf = (value: number, most: number): number => (most > 0 ? Math.max(0, value) / most : 0);

function countBars(figures: readonly Figure[]): readonly Bar[] {
  const most = Math.max(...figures.map(([, , value]) => value));
  return figures.map(([key, label, value]) => ({
    key,
    label,
    value: String(value),
    fraction: shareOf(value, most),
  }));
}

function amountBars(figures: readonly Figure[]): readonly Bar[] {
  const most = Math.max(...figures.map(([, , minor]) => minor));
  return figures.map(([key, label, minor]) => ({
    key,
    label,
    value: formatShortAmount(clientAmount(minor)),
    spoken: formatAmount(clientAmount(minor)),
    fraction: shareOf(minor, most),
  }));
}

export const PROGRESS_VIEW: ReportView<ProgressReport["summary"]> = {
  total: ({ weddings }) => weddings,
  finding: progressFinding,
  note: progressNote,
  bars: ({ lateTasks, waitingAnswers, lateAnswers }) =>
    countBars([
      ["late-tasks", "Tasks late", lateTasks],
      ["waiting-answers", "With the family", waitingAnswers],
      ["late-answers", "Answers late", lateAnswers],
    ]),
};

export const ANSWERS_VIEW: ReportView<AnswerReport["summary"]> = {
  total: (summary) => summary.waiting + answersGiven(summary),
  finding: answersFinding,
  note: answersNote,
  bars: ({ approved, changesAsked, declined, waiting }) =>
    countBars([
      ["approved", "Approved", approved],
      ["changes", "Asked for changes", changesAsked],
      ["declined", "Said no", declined],
      ["waiting", "Still waiting", waiting],
    ]),
};

export const GUESTS_VIEW: ReportView<GuestReport["summary"]> = {
  total: ({ people }) => people.invited,
  finding: guestsFinding,
  note: guestsNote,
  bars: ({ people }) =>
    countBars([
      ["invited", "Asked", people.invited],
      ["coming", "Coming", people.coming],
      ["waiting", "To answer", people.waiting],
    ]),
};

export const BUDGETS_VIEW: ReportView<BudgetReport["summary"]> = {
  total: ({ weddings }) => weddings,
  finding: budgetFinding,
  note: budgetNote,
  hasLongValues: true,
  bars: ({ planned, approved, received, late }) =>
    amountBars([
      ["planned", "Planned", planned.minor],
      ["approved", "Approved", approved.minor],
      ["paid", "Paid", received.minor],
      ["late", "Late", late.minor],
    ]),
};

export const VENDORS_VIEW: ReportView<VendorReport["summary"]> = {
  total: ({ vendors }) => vendors,
  finding: vendorsFinding,
  note: vendorsNote,
  bars: ({ vendors, chosen, signed }) =>
    countBars([
      ["offered", "Put forward", vendors],
      ["chosen", "Chosen", chosen],
      ["signed", "Signed", signed],
    ]),
};

export const FUNCTIONS_VIEW: ReportView<FunctionReport["summary"]> = {
  total: ({ functions }) => functions,
  finding: functionsFinding,
  note: functionsNote,
  bars: ({ toCome, ready, stuck, unsent }) =>
    countBars([
      ["to-come", "To come", toCome],
      ["ready", "Ready", ready],
      ["stuck", "Stuck", stuck],
      ["unsent", "Last sheet not sent", unsent],
    ]),
};

export const CLOSING_VIEW: ReportView<ClosingReport["summary"]> = {
  total: ({ weddings }) => weddings,
  finding: closingFinding,
  note: closingNote,
  bars: ({ lateTasks, openIncidents, seriousIncidents }) =>
    countBars([
      ["late-tasks", "Tasks late", lateTasks],
      ["incidents", "Incidents to fix", openIncidents],
      ["serious", "Serious ones", seriousIncidents],
    ]),
};

export const HOTEL_REQUESTS_VIEW: ReportView<HotelRequestReport["summary"]> = {
  total: ({ requests }) => requests,
  finding: hotelRequestsFinding,
  note: hotelRequestsNote,
  bars: ({ requests, visited, offered, accepted, booked }) =>
    countBars([
      ["asked", "Asked", requests],
      ["visited", "Saw the hotel", visited],
      ["offered", "Got a price", offered],
      ["accepted", "Said yes to it", accepted],
      ["booked", "Booked", booked],
    ]),
};

/** Whether a wedding leaves less than AMPM means to keep. */
export const isUnderTarget = (
  { marginPercent }: Pick<MarginReportRow, "marginPercent">,
  target: MarginReport["summary"]["target"],
): boolean => target !== null && marginPercent !== null && marginPercent < target.percent;

/** "16.1%", or "16.1%, under" where that is less than AMPM means to keep. */
export const marginText = (percent: number, isUnder: boolean): string =>
  isUnder ? `${percentText(percent)}, under` : percentText(percent);

/** How many weddings the card of all the reports has room for. */
const MOST_BARS = 5;

/** The weddings that leave the least, of those with a margin to show. */
export function marginBars(
  rows: readonly MarginReportRow[],
  target: MarginReport["summary"]["target"],
): readonly Bar[] {
  const known = rows.flatMap((row) =>
    row.marginPercent === null ? [] : [{ row, percent: row.marginPercent }],
  );
  const least = known.sort((a, b) => a.percent - b.percent).slice(0, MOST_BARS);
  const most = Math.max(0, ...least.map(({ percent }) => percent));
  return least.map(({ row, percent }) => ({
    key: row.wedding.id,
    label: row.wedding.name,
    value: marginText(percent, isUnderTarget(row, target)),
    fraction: shareOf(percent, most),
    isShort: isUnderTarget(row, target),
  }));
}
