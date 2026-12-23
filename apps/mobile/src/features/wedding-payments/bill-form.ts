import type {
  BudgetSide,
  ContractSupplier,
  WeddingBill,
  WeddingBillInput,
  WeddingBillUpdateRequest,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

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

/** What the sheet is opened for: a bill to change, or the side a new one is from. */
export type BillTarget = WeddingBill | BudgetSide;

/** The choice that a bill is on no line of the budget. */
export const NO_LINE = "none";

export interface BillDraft extends InvoiceDraft {
  readonly hotelId: string;
  readonly vendorName: string;
  readonly lineId: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const BILL_LABELS = { hotelId: "Hotel", vendorName: "Vendor", ...INVOICE_LABELS } as const;
export type BillField = keyof typeof BILL_LABELS;
export const BILL_FIELD_ORDER: readonly BillField[] = [
  "hotelId",
  "vendorName",
  "number",
  "issueDate",
  "dueDate",
  "amount",
];

export const sideOf = (target: BillTarget): BudgetSide =>
  typeof target === "string" ? target : target.party;

export function draftFromBill(target: BillTarget): BillDraft {
  if (typeof target === "string") {
    return { ...newInvoiceDraft(), hotelId: "", vendorName: "", lineId: NO_LINE };
  }
  const { supplier, line, cost } = target;
  return {
    ...draftFromPrinted(target, cost.minor),
    hotelId: supplier.hotelId ?? "",
    vendorName: supplier.hotelId ? "" : supplier.name,
    lineId: line?.id ?? NO_LINE,
  };
}

export function checkBill(
  draft: BillDraft,
  side: BudgetSide,
  today: string,
): Record<BillField, string | undefined> {
  const hasVendor = textOrNull(withoutNul(draft.vendorName)) !== null;
  return {
    hotelId: side === "hotel" && draft.hotelId === "" ? "Choose the hotel" : undefined,
    vendorName: side === "vendor" && !hasVendor ? "Say who the vendor is" : undefined,
    ...checkInvoice(draft, today),
  };
}

const supplierOf = ({ hotelId, vendorName }: BillDraft, side: BudgetSide): ContractSupplier =>
  side === "hotel"
    ? { party: side, hotelId }
    : { party: side, name: withoutNul(vendorName).trim() };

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
