import {
  CONTRACT_DAYS_MESSAGE,
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type ClientContractCreateRequest,
  type ClientContractUpdateRequest,
  type ContractParty,
  type Money,
  type SupplierContractCreateRequest,
  type SupplierContractUpdateRequest,
  type WeddingContract,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import {
  checkSupplier,
  draftFromSupplier,
  NO_SUPPLIER,
  SUPPLIER_LABELS,
  supplierOf,
  type SupplierDraft,
} from "@/features/paper-suppliers/supplier-draft";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

import { isWithSupplier } from "./contracts.format";

/*
 * What the form for a contract holds and sends (D-324). Who a contract is with is settled when it is written, so
 * a new one starts from its side. Amounts are typed in rupees. No fetching, no rendering.
 */

/** A new contract with a vendor the family chose, with what is known of it already (D-335). */
export interface VendorContractStart {
  readonly optionId: string;
  readonly title: string;
  readonly cost: Money | null;
  readonly lineIds: readonly string[];
}

/** What the sheet is opened for: a contract to change, the side a new one is with, or the vendor it is with. */
export type ContractTarget = WeddingContract | ContractParty | VendorContractStart;

export interface ContractDraft extends SupplierDraft {
  readonly title: string;
  readonly amount: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly lineIds: readonly string[];
  readonly notes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const CONTRACT_LABELS = {
  ...SUPPLIER_LABELS,
  title: "What it’s for",
  startDate: "From",
  endDate: "Until",
  amount: "Amount",
} as const;
export type ContractField = keyof typeof CONTRACT_LABELS;
export const CONTRACT_FIELD_ORDER = Object.keys(CONTRACT_LABELS) as readonly ContractField[];
export type ContractErrors = Readonly<Record<ContractField, string | undefined>>;

/** The contract a target is; null for a new one. */
export const contractOf = (target: ContractTarget): WeddingContract | null =>
  typeof target === "string" || "optionId" in target ? null : target;

/** Who a target is with. */
export function partyOf(target: ContractTarget): ContractParty {
  if (typeof target === "string") return target;
  return "optionId" in target ? "vendor" : target.party;
}

const EMPTY: ContractDraft = {
  ...NO_SUPPLIER,
  title: "",
  amount: "",
  startDate: "",
  endDate: "",
  lineIds: [],
  notes: "",
};

export function draftFromContract(target: ContractTarget): ContractDraft {
  if (typeof target === "string") return EMPTY;
  if ("optionId" in target) {
    const { cost, ...start } = target;
    return { ...EMPTY, ...start, amount: cost ? rupeesFromMinor(cost.minor) : "" };
  }
  const terms = {
    title: target.title,
    startDate: target.startDate ?? "",
    endDate: target.endDate ?? "",
    notes: target.internalNotes ?? "",
  };
  if (!isWithSupplier(target)) {
    return { ...EMPTY, ...terms, amount: rupeesFromMinor(target.amount.minor) };
  }
  return {
    ...terms,
    ...draftFromSupplier(target.supplier),
    amount: rupeesFromMinor(target.cost.minor),
    lineIds: target.lines.map(({ id }) => id),
  };
}

const dayFault = (day: string): string | undefined =>
  day === "" || isIsoDate(day) ? undefined : "Choose a day, or leave it empty";

const isEmpty = (text: string): boolean => textOrNull(withoutNul(text)) === null;

const NOBODY = { hotelId: undefined, optionId: undefined, vendorName: undefined } as const;

/** What is wrong with it; `hasVendors` when the wedding has vendors to choose from. */
export function checkContract(
  draft: ContractDraft,
  party: ContractParty,
  hasVendors = false,
): ContractErrors {
  const { title, amount, startDate, endDate } = draft;
  const endsFirst = isIsoDate(startDate) && isIsoDate(endDate) && endDate < startDate;
  return {
    ...(party === "client" ? NOBODY : checkSupplier(draft, party, hasVendors)),
    title: isEmpty(title) ? "Say what it is for" : undefined,
    amount: rupeesFault(amount, "amount", true),
    startDate: dayFault(startDate),
    endDate: endsFirst ? CONTRACT_DAYS_MESSAGE : dayFault(endDate),
  };
}

const termsOf = ({ title, startDate, endDate, notes }: ContractDraft) => ({
  title: withoutNul(title).trim(),
  startDate: startDate || null,
  endDate: endDate || null,
  internalNotes: textOrNull(withoutNul(notes)),
});

const amountOf = ({ amount }: ContractDraft) =>
  moneyFromRupees(amount) ?? ({ minor: 0, currency: "INR" } as const);

/** What a contract with the client sends, once the draft has passed its checks. */
export const clientBody = (draft: ContractDraft): ClientContractCreateRequest => ({
  ...termsOf(draft),
  amount: amountOf(draft),
});

/** What one with a hotel or a vendor sends; its lines in one order, so ticking in another is no change. */
export const supplierBody = (
  draft: ContractDraft,
  party: "hotel" | "vendor",
): SupplierContractCreateRequest => ({
  ...termsOf(draft),
  supplier: supplierOf(draft, party),
  cost: amountOf(draft),
  lineIds: [...draft.lineIds].sort(),
});

/** What an edit of the client's sends: only what changed since the sheet opened. */
export const clientChanges = (
  draft: ContractDraft,
  contract: WeddingContract,
): ClientContractUpdateRequest =>
  changedEntries(clientBody(draft), clientBody(draftFromContract(contract)));

/** What an edit of a hotel's or a vendor's sends. */
export const supplierChanges = (
  draft: ContractDraft,
  contract: WeddingContract,
  party: "hotel" | "vendor",
): SupplierContractUpdateRequest =>
  changedEntries(supplierBody(draft, party), supplierBody(draftFromContract(contract), party));
