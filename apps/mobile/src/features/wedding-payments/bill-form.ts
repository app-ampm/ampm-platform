import type {
  BudgetSide,
  WeddingBill,
  WeddingBillInput,
  WeddingBillUpdateRequest,
} from "@ampm/core";

import { changedEntries } from "@/features/hotels-admin/hotel-form-fields";
import {
  checkSupplier,
  draftFromSupplier,
  NO_SUPPLIER,
  SUPPLIER_LABELS,
  supplierOf,
  type SupplierDraft,
} from "@/features/paper-suppliers/supplier-draft";

import {
  amountOf,
  checkInvoice,
  draftFromPrinted,
  INVOICE_LABELS,
  newInvoiceDraft,
  printedBody,
  type InvoiceDraft,
} from "./invoice-form";

/*
 * What the form for a hotel's or a vendor's bill holds and sends (TW-81, D-325): what is printed on it, who it is
 * from, and the line of the budget it is spent on. No fetching, no rendering.
 */

/** A new bill from a vendor the family chose, on the line of the budget its price is on (D-335). */
export interface VendorBillStart {
  readonly optionId: string;
  readonly lineId: string | null;
}

/** What the sheet is opened for: a bill to change, the side a new one is from, or the vendor it is from. */
export type BillTarget = WeddingBill | BudgetSide | VendorBillStart;

/** The choice that a bill is on no line of the budget. */
export const NO_LINE = "none";

export interface BillDraft extends InvoiceDraft, SupplierDraft {
  readonly lineId: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const BILL_LABELS = { ...SUPPLIER_LABELS, ...INVOICE_LABELS } as const;
export type BillField = keyof typeof BILL_LABELS;
export const BILL_FIELD_ORDER: readonly BillField[] = [
  "hotelId",
  "optionId",
  "vendorName",
  "number",
  "issueDate",
  "dueDate",
  "amount",
];

/** The bill a target is; null for a new one. */
export const billOf = (target: BillTarget): WeddingBill | null =>
  typeof target === "string" || "optionId" in target ? null : target;

export function sideOf(target: BillTarget): BudgetSide {
  if (typeof target === "string") return target;
  return "optionId" in target ? "vendor" : target.party;
}

export function draftFromBill(target: BillTarget): BillDraft {
  const empty = { ...newInvoiceDraft(), ...NO_SUPPLIER, lineId: NO_LINE };
  if (typeof target === "string") return empty;
  if ("optionId" in target) {
    return { ...empty, optionId: target.optionId, lineId: target.lineId ?? NO_LINE };
  }
  const { supplier, line, cost } = target;
  return {
    ...draftFromPrinted(target, cost.minor),
    ...draftFromSupplier(supplier),
    lineId: line?.id ?? NO_LINE,
  };
}

/** What is wrong with it; `hasVendors` when the wedding has vendors to choose from. */
export const checkBill = (
  draft: BillDraft,
  side: BudgetSide,
  today: string,
  hasVendors = false,
): Record<BillField, string | undefined> => ({
  ...checkSupplier(draft, side, hasVendors),
  ...checkInvoice(draft, today),
});

/** What a bill sends, once the draft has passed its checks. */
export const billBody = (draft: BillDraft, side: BudgetSide) =>
  ({
    ...printedBody(draft),
    cost: amountOf(draft),
    supplier: supplierOf(draft, side),
    lineId: draft.lineId === NO_LINE ? null : draft.lineId,
  }) satisfies WeddingBillInput;

/** What an edit sends: only what changed since the sheet opened. */
export const billChanges = (draft: BillDraft, bill: WeddingBill): WeddingBillUpdateRequest =>
  changedEntries(billBody(draft, bill.party), billBody(draftFromBill(bill), bill.party));
