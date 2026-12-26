import { GUESTS_FEATURE, WEDDING_DAY_FEATURE } from "@ampm/core";

/*
 * The reports over AMPM's weddings (TW-83, permission-matrix §5.16, D-342) and the row of the matrix each stands on. A
 * report's own right covers all it says: whoever may run it needs no right to the tasks, the bills or the vendors it
 * counts. Its scope is decide()'s, all of the weddings or the person's own. Who may run one is in `reports.ts`; the names
 * are apart from it because every page of the app knows them, and only the team's need the matrix (D-351).
 */
const ROWS = {
  weddings: "wedding_progress_deadlines_approval",
  answers: "wedding_progress_deadlines_approval",
  guests: "rsvp_progress_function_attendance",
  budgets: "budget_estimate_approved_payments",
  margins: "budget_internal",
  vendors: "vendor_selection_contracts_deliverables",
  "hotel-requests": "hotel_shortlist_enquiries_site",
  functions: "function_schedules_run_show",
  closing: "overdue_tasks_incidents_final",
} as const;

/** One of those reports, by the name its page and its address have. */
export type WeddingReport = keyof typeof ROWS;

/** All of them, in the order a person reads them. */
export const WEDDING_REPORTS = [
  "weddings",
  "answers",
  "guests",
  "budgets",
  "margins",
  "vendors",
  "functions",
  "closing",
  "hotel-requests",
] as const satisfies readonly WeddingReport[];

/** The reports that are there only while a switch of their own is on, inside the weddings' (D-353, D-399). */
const SWITCHES: Partial<Readonly<Record<WeddingReport, string>>> = {
  guests: GUESTS_FEATURE,
  functions: WEDDING_DAY_FEATURE,
  closing: WEDDING_DAY_FEATURE,
};

/**
 * The switch a report has besides the weddings'; undefined for one that has none.
 *
 * @example
 * reportSwitch("guests"); // "guests"
 */
export const reportSwitch = (report: WeddingReport): string | undefined => SWITCHES[report];

/** The row of §5.16 a report stands on, for what may be taken away of it (`exportClassesOf`). */
export const reportRow = (report: WeddingReport): (typeof ROWS)[WeddingReport] => ROWS[report];

/**
 * The key that runs a report, or takes it away.
 *
 * @example
 * reportKey("margins", "export"); // "reports.budget_internal.export"
 */
export const reportKey = (report: WeddingReport, action: "read" | "export"): string =>
  `reports.${ROWS[report]}.${action}`;

/**
 * What takes AMPM's books to its accountant (architecture §10, D-343): the right to take what the weddings cost, since
 * the file holds every cost.
 */
export const BOOKS_KEY = reportKey("margins", "export");
