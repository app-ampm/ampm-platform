import { z } from "zod";

import { cursorQuery, isoDateTime, money, page, uuid } from "./common.js";
import { paymentStatus } from "./payments.js";

/*
 * TW-80 reconciliation (W7 slice 7e-1, D-239). Once a day the API fetches the payment gateway's
 * settlement report for the last few days, keeps each line, and matches it to an AMPM payment by
 * order id. Anything that does not agree becomes an item for Finance, who resolves it with a note:
 * nothing here changes a payment. Finance and the Super Admin only (RESTRICTED-FINANCE: the gateway's
 * fees are on the lines).
 */

/**
 * How reconciliation reads the gateway (`finance.reconciliation`). A captured payment the gateway has
 * not settled after `notSettledAfterDays` is flagged; each run asks for the last `lookbackDays` days
 * of reports, so a missed run or a late report is caught the next day.
 *
 * @example reconciliationPolicy.parse({}); // { notSettledAfterDays: 4, lookbackDays: 7 }
 */
export const reconciliationPolicy = z
  .object({
    notSettledAfterDays: z.number().int().min(1).max(30).default(4),
    lookbackDays: z.number().int().min(1).max(31).default(7),
  })
  .strict();
export type ReconciliationPolicy = z.infer<typeof reconciliationPolicy>;

export const settlementLineType = z.enum(["payment", "refund", "transfer", "adjustment", "other"]);
export type SettlementLineType = z.infer<typeof settlementLineType>;

export const reconciliationItemKind = z.enum(["not_in_ampm", "differs", "not_settled"]);
export type ReconciliationItemKind = z.infer<typeof reconciliationItemKind>;

export const reconciliationItemStatus = z.enum(["open", "resolved", "cleared"]);
export type ReconciliationItemStatus = z.infer<typeof reconciliationItemStatus>;

/** A settlement line as the gateway reported it. */
export const settlementLineView = z
  .object({
    id: uuid,
    entityId: z.string(),
    lineType: settlementLineType,
    orderId: z.string().nullable(),
    settlementId: z.string().nullable(),
    amount: money,
    fee: money.nullable(),
    tax: money.nullable(),
    settledAt: isoDateTime.nullable(),
    reportDate: z.iso.date(),
  })
  .strict();
export type SettlementLineView = z.infer<typeof settlementLineView>;

/** The AMPM payment an item is about, with the account it belongs to. */
export const reconciledPaymentView = z
  .object({
    id: uuid,
    accountId: uuid,
    accountName: z.string(),
    amount: money,
    status: paymentStatus,
    providerRef: z.string().nullable(),
    relatedType: z.string().nullable(),
    relatedId: uuid.nullable(),
    paidAt: isoDateTime.nullable(),
  })
  .strict();
export type ReconciledPaymentView = z.infer<typeof reconciledPaymentView>;

export const reconciliationItemView = z
  .object({
    id: uuid,
    kind: reconciliationItemKind,
    status: reconciliationItemStatus,
    detectedAt: isoDateTime,
    line: settlementLineView.nullable(),
    payment: reconciledPaymentView.nullable(),
    resolutionNote: z.string().nullable(),
    resolvedAt: isoDateTime.nullable(),
    resolvedByName: z.string().nullable(),
  })
  .strict();
export type ReconciliationItemView = z.infer<typeof reconciliationItemView>;

/** `GET /crm/reconciliation/items`: open items by default, oldest finding first. */
export const reconciliationItemsQuery = cursorQuery
  .extend({
    status: reconciliationItemStatus.default("open"),
    kind: reconciliationItemKind.optional(),
  })
  .strict();
export type ReconciliationItemsQuery = z.infer<typeof reconciliationItemsQuery>;

export const reconciliationItemPage = page(reconciliationItemView);
export type ReconciliationItemPage = z.infer<typeof reconciliationItemPage>;

/** `GET /crm/reconciliation`: where reconciliation stands. */
export const reconciliationSummary = z
  .object({
    open: z
      .object({
        not_in_ampm: z.number().int(),
        differs: z.number().int(),
        not_settled: z.number().int(),
      })
      .strict(),
    linesLast30Days: z.number().int().min(0),
    matchedLast30Days: z.number().int().min(0),
    latestReportDate: z.iso.date().nullable(),
    policy: reconciliationPolicy,
  })
  .strict();
export type ReconciliationSummary = z.infer<typeof reconciliationSummary>;

/** `POST /crm/reconciliation/items/:id/resolve`: why it needs nothing more. */
export const reconciliationResolveRequest = z
  .object({ note: z.string().trim().min(3, "Say why in a few words").max(500) })
  .strict();
export type ReconciliationResolveRequest = z.infer<typeof reconciliationResolveRequest>;

/** `POST /crm/reconciliation/run` and the daily job: what one run found. */
export const reconciliationRunResult = z
  .object({
    days: z.number().int().min(0),
    failedDays: z.number().int().min(0),
    newLines: z.number().int().min(0),
    newItems: z.number().int().min(0),
    cleared: z.number().int().min(0),
  })
  .strict();
export type ReconciliationRunResult = z.infer<typeof reconciliationRunResult>;
