import type { ReportFilters } from "@ampm/api-client";
import { indiaDate, indiaDay, type AnswerReportState, type ReportWeddings } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";

import type { FunnelWindow } from "@/features/sales/lead-funnel";

/* What a report is narrowed to on its page, and what the server is asked for by it. No React, no fetching. */

/** What is chosen on a report's page; each report reads the part of it that it knows. */
export interface ReportAsk {
  readonly weddings: ReportWeddings;
  /** One wedding alone, whether it goes on or is over; null for all of them. */
  readonly projectId: string | null;
  readonly state: AnswerReportState;
  /** The same choice of days as the leads have. */
  readonly days: FunnelWindow;
}

export const ALL_ASKED: ReportAsk = {
  weddings: "current",
  projectId: null,
  state: "all",
  days: "all",
};

/** The first day of some days until today, by India's calendar; undefined for all of them. */
function firstDay(days: FunnelWindow, now: Date): string | undefined {
  if (days === "all") return undefined;
  if (days === "this_year") return `${indiaDay(now).slice(0, 4)}-01-01`;
  return indiaDay(indiaDate(now, days === "last_30" ? -30 : -90));
}

/** The reports that can be about one wedding alone. */
const ABOUT_ONE: readonly WeddingReport[] = ["answers", "guests", "vendors", "functions"];

/** Whether a report can be narrowed to one wedding, which its page then offers. */
export const canBeAboutOne = (report: WeddingReport): boolean => ABOUT_ONE.includes(report);

/**
 * The filters one report knows, and no other: the server refuses one it doesn't.
 *
 * @example
 * filtersFor("hotel-requests", { ...ALL_ASKED, days: "this_year" }, now); // { from: "2026-01-01" }
 */
export function filtersFor(report: WeddingReport, ask: ReportAsk, now: Date): ReportFilters {
  const { weddings, state, days } = ask;
  if (report === "hotel-requests") {
    const from = firstDay(days, now);
    return from ? { from } : {};
  }
  const one = canBeAboutOne(report) && ask.projectId ? { projectId: ask.projectId } : {};
  return { weddings, ...(report === "answers" ? { state } : {}), ...one };
}
