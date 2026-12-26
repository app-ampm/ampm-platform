import { useMutation } from "@tanstack/react-query";
import type { ZodType } from "zod";
import {
  answerReport,
  budgetReport,
  closingReportAnswer,
  functionReport,
  guestReport,
  hotelRequestReport,
  marginReport,
  progressReport,
  reportFile,
  vendorReport,
  type AnswerReport,
  type AnswerReportFilters,
  type AnswerReportRow,
  type BudgetReport,
  type BudgetReportRow,
  type ClosingReportAnswer,
  type FunctionReport,
  type FunctionReportRow,
  type GuestReport,
  type GuestReportRow,
  type HotelRequestReport,
  type HotelRequestReportFilters,
  type HotelRequestReportRow,
  type MarginReport,
  type MarginReportRow,
  type ProgressReport,
  type ProgressReportRow,
  type ReportFile,
  type VendorReport,
  type VendorReportRow,
  type WeddingReportFilters,
} from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";

import { useApiClient } from "../provider";
import { useCursorPages, type CursorListResult } from "./use-cursor-list";

/*
 * The team's reports over its weddings (TW-83, §5.16, D-342): a page of rows at a time, with what all of them come to.
 * Anything written anywhere may change one, so a report is read again each time it is opened.
 */

export const REPORTS_QUERY_KEY = ["projects-admin", "reports"] as const;

/** What narrows a report; one it does not know is refused by the server. */
export type ReportFilters = Partial<
  WeddingReportFilters & AnswerReportFilters & HotelRequestReportFilters
>;

/** A report as a screen reads it: its rows so far, and what all of its rows come to. */
export interface ReportResult<Row, Summary> extends CursorListResult<Row> {
  readonly summary: Summary | null;
  /** There were more rows than a report holds, and the rest are in neither the rows nor the sums. */
  readonly truncated: boolean;
}

export interface ReportOptions {
  /** False for a report the person may not run. */
  readonly enabled?: boolean | undefined;
}

/**
 * A report's address, with only the filters that were given, in a fixed order.
 *
 * @example
 * reportPath("answers", { state: "late" }); // "/projects-admin/reports/answers?state=late"
 */
export function reportPath(
  address: string,
  filters: ReportFilters & { readonly cursor?: string | undefined },
): string {
  const { weddings, projectId, state, from, to, cursor } = filters;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ weddings, projectId, state, from, to, cursor })) {
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return `/projects-admin/reports/${address}${search ? `?${search}` : ""}`;
}

interface ReportPageOf<Row, Summary> {
  readonly items: readonly Row[];
  readonly summary: Summary;
  readonly nextCursor: string | null;
  readonly truncated: boolean;
}

function useReport<Row, Summary>(
  report: WeddingReport,
  schema: ZodType<ReportPageOf<Row, Summary>>,
  filters: ReportFilters,
  { enabled }: ReportOptions,
): ReportResult<Row, Summary> {
  const api = useApiClient();
  const { first, ...rows } = useCursorPages<Row, ReportPageOf<Row, Summary>>(
    [...REPORTS_QUERY_KEY, report, filters],
    (cursor, signal) => api.get(reportPath(report, { ...filters, cursor }), schema, signal),
    { enabled, keepPreviousData: true, staleTime: 0 },
  );
  return { ...rows, summary: first?.summary ?? null, truncated: first?.truncated ?? false };
}

/**
 * How each wedding is coming along: what is open, late and answered, and what is due next.
 *
 *   const { summary, items } = useProgressReport({ weddings: "current" });
 */
export const useProgressReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<ProgressReportRow, ProgressReport["summary"]> =>
  useReport("weddings", progressReport, filters, options);

/** What the families were asked, and when they answered. */
export const useAnswerReport = (
  filters: Partial<AnswerReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<AnswerReportRow, AnswerReport["summary"]> =>
  useReport("answers", answerReport, filters, options);

/** What the families agreed to and paid, by wedding. */
export const useBudgetReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<BudgetReportRow, BudgetReport["summary"]> =>
  useReport("budgets", budgetReport, filters, options);

/** How the guests of the weddings answered, function by function; there while guests are switched on. */
export const useGuestReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<GuestReportRow, GuestReport["summary"]> =>
  useReport("guests", guestReport, filters, options);

/** What the weddings cost AMPM and leave it. The server notes who looked. */
export const useMarginReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<MarginReportRow, MarginReport["summary"]> =>
  useReport("margins", marginReport, filters, options);

/** Who works on the weddings, on which paper, and what they still bring. */
export const useVendorReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<VendorReportRow, VendorReport["summary"]> =>
  useReport("vendors", vendorReport, filters, options);

/** How each function is prepared, and when it began; there while the wedding day is switched on (D-430). */
export const useFunctionReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<FunctionReportRow, FunctionReport["summary"]> =>
  useReport("functions", functionReport, filters, options);

/** What is still open on each wedding, with what it left for Finance and the Super Admin, whose look is noted. */
export const useClosingReport = (
  filters: Partial<WeddingReportFilters> = {},
  options: ReportOptions = {},
): ReportResult<ClosingReportAnswer["items"][number], ClosingReportAnswer["summary"]> =>
  useReport("closing", closingReportAnswer, filters, options);

/** What clients asked of hotels between two days, and what became of it. */
export const useHotelRequestReport = (
  filters: HotelRequestReportFilters = {},
  options: ReportOptions = {},
): ReportResult<HotelRequestReportRow, HotelRequestReport["summary"]> =>
  useReport("hotel-requests", hotelRequestReport, filters, options);

export interface ReportFileRequest {
  readonly report: WeddingReport;
  /** The same as on the page, so that the file holds what was on show. */
  readonly filters: ReportFilters;
}

/**
 * A report as a file, with the columns this person may take away; the server notes who took it (P-10).
 *
 *   useReportFile().mutate({ report: "budgets", filters }, { onSuccess: ({ fileName, csv }) => save(fileName, csv) });
 */
export function useReportFile() {
  const api = useApiClient();
  return useMutation<ReportFile, Error, ReportFileRequest>({
    mutationFn: ({ report, filters }) =>
      api.get(reportPath(`${report}/export`, filters), reportFile),
  });
}
