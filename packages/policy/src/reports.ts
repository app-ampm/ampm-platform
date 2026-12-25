import { holdsKey, type PolicyPrincipal } from "./engine";
import { exportClassesOf } from "./exports";
import { reportKey, reportRow, type WeddingReport } from "./report-keys";

/* Who may run the reports over AMPM's weddings, and take the books. */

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
 * Whether a person may take the books: Finance and the Super Admin. The file is the payments ledger too, so it takes the
 * right to read that; and a custom role alone never has it, as no file with a cost is ever its (P-10).
 *
 * @example
 * canTakeBooks({ type: "staff", roles: ["FA"] }); // true
 */
export const canTakeBooks = (principal: PolicyPrincipal): boolean =>
  holdsKey(principal, "crm.payments.read") &&
  (exportClassesOf(principal, reportRow("margins"))?.has("RESTRICTED-FINANCE") ?? false);
