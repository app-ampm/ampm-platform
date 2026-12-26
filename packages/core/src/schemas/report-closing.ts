import { z } from "zod";

import { money } from "./common";
import { finalAccountStatus } from "./final-account";
import { reportedWedding, reportPage } from "./reports";

/*
 * What is still open on AMPM's weddings (TW-83, permission-matrix §5.16 "Overdue tasks, incidents, final reconciliation,
 * closure report", AC-30.1, D-430). What a wedding left is Finance's and the Super Admin's, so they have an answer of
 * their own: a Project Manager's holds no such field.
 */

const count = z.number().int().nonnegative();

export const closingReportRow = z
  .object({
    wedding: reportedWedding,
    lead: z.string(),
    /** Its open tasks whose day has passed. */
    lateTasks: count,
    /** Its incidents: still to fix, how many of those are serious, and fixed. */
    incidents: z.object({ open: count, serious: count, fixed: count }).strict(),
    /** How many of the closing items are left, and the day it was closed; null until the wedding is being closed. */
    closing: z.object({ left: count, closedOn: z.iso.date().nullable() }).strict().nullable(),
    account: finalAccountStatus,
  })
  .strict();
export type ClosingReportRow = z.infer<typeof closingReportRow>;

const summary = z
  .object({
    weddings: count,
    /** Those with a late task, an incident to fix, or something left before they are closed. */
    withOpen: count,
    lateTasks: count,
    openIncidents: count,
    seriousIncidents: count,
    /** Those being closed. */
    closing: count,
    /** Those being closed or closed whose final account nobody approved yet. */
    accountsToApprove: count,
  })
  .strict();

export const closingReport = reportPage(closingReportRow, summary);
export type ClosingReport = z.infer<typeof closingReport>;

/** What a wedding's account said as it was prepared (`leftOf`). RESTRICTED-FINANCE. */
export const accountLeft = z
  .object({ billed: money, cost: money, margin: money, marginPercent: z.number().nullable() })
  .strict();
export type AccountLeft = z.infer<typeof accountLeft>;

/** The same row with what the wedding left; null while nobody has prepared its account. */
export const closingFinanceRow = closingReportRow.extend({ left: accountLeft.nullable() }).strict();
export type ClosingFinanceRow = z.infer<typeof closingFinanceRow>;

export const closingFinanceReport = reportPage(
  closingFinanceRow,
  // Of the accounts that are prepared or approved, as they were then; null while there are none.
  summary.extend({ left: accountLeft.nullable() }).strict(),
);
export type ClosingFinanceReport = z.infer<typeof closingFinanceReport>;

/** What the server answers, by who asks. Each is strict, so a page can't take the one for the other. */
export const closingReportAnswer = z.union([closingFinanceReport, closingReport]);
export type ClosingReportAnswer = z.infer<typeof closingReportAnswer>;
