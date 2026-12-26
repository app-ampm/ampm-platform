import type { Href } from "expo-router";

import { WEDDING_REPORTS, type WeddingReport } from "@ampm/policy";

/* What each report over the weddings is called, and where it opens (TW-83, D-342). */

export interface ReportName {
  /** The page's title. */
  readonly title: string;
  readonly line: string;
  /** Over its table. */
  readonly rows: string;
  /** What stands there while there is nothing to report on: a title, so without a full stop. */
  readonly none: string;
}

export const REPORT_NAMES: Readonly<Record<WeddingReport, ReportName>> = {
  weddings: {
    title: "How weddings are going",
    line: "What is open, what is late, and what is due next",
    rows: "Wedding by wedding",
    none: "No weddings here yet",
  },
  answers: {
    title: "What families answered",
    line: "What we asked them, and how long they took",
    rows: "Each thing we asked",
    none: "Nothing like this was asked",
  },
  guests: {
    title: "How guests answered",
    line: "Who comes to each function, and who has still to answer",
    rows: "Function by function",
    none: "Nobody is asked to a function yet",
  },
  budgets: {
    title: "What families pay",
    line: "Planned, approved and paid",
    rows: "Wedding by wedding",
    none: "No weddings here yet",
  },
  margins: {
    title: "What we keep",
    line: "What weddings cost us, and what they leave",
    rows: "Wedding by wedding",
    none: "No weddings here yet",
  },
  vendors: {
    title: "Vendors at work",
    line: "Who was chosen, who has signed, and what they still bring",
    rows: "Each vendor on a wedding",
    none: "No vendors here yet",
  },
  functions: {
    title: "How functions are run",
    line: "What is checked, what the crew was sent, and when each began",
    rows: "Function by function",
    none: "No function is planned yet",
  },
  closing: {
    title: "What is still open",
    line: "Late tasks, incidents, and what is left before a wedding is closed",
    rows: "Wedding by wedding",
    none: "No weddings here yet",
  },
  "hotel-requests": {
    title: "Requests to hotels",
    line: "What clients asked for, and what became of it",
    rows: "Each request",
    none: "Nobody asked for a hotel in these days",
  },
};

export const REPORTS_HREF = "/finance/reports";

export const reportHref = (report: WeddingReport): Href => ({
  pathname: "/finance/reports/[report]",
  params: { report },
});

/** The report an address names; null for one that is none. */
export const reportNamed = (name: string | undefined): WeddingReport | null =>
  WEDDING_REPORTS.find((report) => report === name) ?? null;
