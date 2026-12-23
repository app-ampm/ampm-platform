import { holdsKey, type PolicyPrincipal } from "./engine";
import { exportClassesOf } from "./exports";

/*
 * The reports over AMPM's weddings (TW-83, permission-matrix §5.16, D-342) and the row of the matrix each stands on. A
 * report's own right covers all it says: whoever may run it needs no right to the tasks, the bills or the vendors it
 * counts. Its scope is decide()'s, all of the weddings or the person's own.
 */
const ROWS = {
  weddings: "wedding_progress_deadlines_approval",
  answers: "wedding_progress_deadlines_approval",
  budgets: "budget_estimate_approved_payments",
  margins: "budget_internal",
  vendors: "vendor_selection_contracts_deliverables",
  "hotel-requests": "hotel_shortlist_enquiries_site",
} as const;

/** One of those reports, by the name its page and its address have. */
export type WeddingReport = keyof typeof ROWS;

/** All of them, in the order a person reads them. */
export const WEDDING_REPORTS = [
  "weddings",
  "answers",
  "budgets",
  "margins",
  "vendors",
  "hotel-requests",
] as const satisfies readonly WeddingReport[];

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
 * Whether a person may open a report at all, on some wedding or on every one.
 *
 * @example
 * canRunReport({ type: "staff", roles: ["PM"] }, "budgets"); // true, of their own weddings
 */
export const canRunReport = (principal: PolicyPrincipal, report: WeddingReport): boolean =>
  holdsKey(principal, reportKey(report, "read"));

/**
 * Whether they may keep it as a file.
 *
 * @example
 * canExportReport({ type: "staff", roles: ["PM"] }, "margins"); // false: Finance and the Super Admin alone
 */
export const canExportReport = (principal: PolicyPrincipal, report: WeddingReport): boolean =>
  holdsKey(principal, reportKey(report, "export"));

/**
 * What takes AMPM's books to its accountant (architecture §10, D-343): the right to take what the weddings cost, since
 * the file holds every cost.
 */
export const BOOKS_KEY = reportKey("margins", "export");

/**
 * Whether a person may take the books: Finance and the Super Admin. The file is the payments ledger too, so it takes the
 * right to read that; and a custom role alone never has it, as no file with a cost is ever its (P-10).
 *
 * @example
 * canTakeBooks({ type: "staff", roles: ["FA"] }); // true
 */
export const canTakeBooks = (principal: PolicyPrincipal): boolean =>
  holdsKey(principal, "crm.payments.read") &&
  (exportClassesOf(principal, reportRow("margins"))?.has("RESTRICTED-FINANCE") ?? false);
