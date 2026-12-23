import {
  hasDayPassed,
  type VendorQuote,
  type VendorQuoteUpdateRequest,
  type VendorWeddingQuote,
} from "@ampm/core";

import { moneyToDecimalString, toInternalMoney } from "../../../common/money.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import { functionOf } from "../../vendors/options/vendor-options.view.js";
import type {
  VendorQuoteData,
  VendorQuoteRow,
  VendorWeddingQuoteRow,
} from "./vendor-quotes.repository.js";

/** What a vendor asked, as the team that may know it reads it. */
function toQuote(row: VendorQuoteRow, isLatest: boolean, now: Date): VendorQuote {
  const validUntil = row.validUntil && isoDay(row.validUntil);
  const hasEnded = validUntil !== null && hasDayPassed(validUntil, now);
  return {
    id: row.id,
    optionId: row.vendorAssignmentId,
    versionNumber: row.versionNumber,
    amount: toInternalMoney(row.amount),
    receivedOn: isoDay(row.receivedOn),
    validUntil,
    standing: !isLatest ? "replaced" : hasEnded ? "ended" : "current",
    internalNotes: row.internalNotes,
    hasFile: row.documentId !== null,
    isUsed: row.proposals.length > 0,
    addedBy: row.author,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Quotes in the order they come: each vendor's latest is the first of its own. */
export function toQuotes(rows: readonly VendorQuoteRow[], now: Date): VendorQuote[] {
  return rows.map((row, at) =>
    toQuote(row, rows[at - 1]?.vendorAssignmentId !== row.vendorAssignmentId, now),
  );
}

/** One of a vendor's quotes on the vendor's own page. */
export function toWeddingQuote(row: VendorWeddingQuoteRow): VendorWeddingQuote {
  const { category, project } = row.assignment;
  return {
    id: row.id,
    optionId: row.vendorAssignmentId,
    wedding: project,
    category,
    function: functionOf(row.assignment),
    versionNumber: row.versionNumber,
    amount: toInternalMoney(row.amount),
    receivedOn: isoDay(row.receivedOn),
  };
}

/** A stored quote as a request would send it, for what an edit changes. */
export const asSent = (row: VendorQuoteRow) => ({
  amount: toInternalMoney(row.amount),
  receivedOn: isoDay(row.receivedOn),
  validUntil: row.validUntil && isoDay(row.validUntil),
  internalNotes: row.internalNotes,
});

type QuoteFields = Required<VendorQuoteUpdateRequest>;

export const toQuoteData = (request: QuoteFields): VendorQuoteData => ({
  amount: moneyToDecimalString(request.amount),
  receivedOn: storedDay(request.receivedOn),
  validUntil: request.validUntil === null ? null : storedDay(request.validUntil),
  internalNotes: request.internalNotes,
});

/** A quote as the audit log keeps it: the amount in rupees, and the days as they read. */
export const quoteImage = (request: QuoteFields) => ({
  ...request,
  amount: moneyToDecimalString(request.amount),
});
