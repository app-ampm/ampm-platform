import {
  CONTRACT_DAYS_MESSAGE,
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type ClientContractCreateRequest,
  type ClientContractUpdateRequest,
  type ContractParty,
  type ContractSupplier,
  type SupplierContractCreateRequest,
  type SupplierContractUpdateRequest,
  type WeddingContract,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

import { isWithSupplier } from "./contracts.format";

/*
 * What the form for a contract holds and sends (D-324). Who a contract is with is settled when it is written, so
 * a new one starts from its side. Amounts are typed in rupees. No fetching, no rendering.
 */

/** What the sheet is opened for: a contract to change, or the side a new one is with. */
export type ContractTarget = WeddingContract | ContractParty;

export interface ContractDraft {
  readonly title: string;
  readonly hotelId: string;
  readonly vendorName: string;
  readonly amount: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly lineIds: readonly string[];
  readonly notes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const CONTRACT_LABELS = {
  hotelId: "Hotel",
  vendorName: "Vendor",
  title: "What it’s for",
  startDate: "From",
  endDate: "Until",
  amount: "Amount",
} as const;
export type ContractField = keyof typeof CONTRACT_LABELS;
export const CONTRACT_FIELD_ORDER = Object.keys(CONTRACT_LABELS) as readonly ContractField[];
export type ContractErrors = Readonly<Record<ContractField, string | undefined>>;

/** Who a target is with. */
export const partyOf = (target: ContractTarget): ContractParty =>
  typeof target === "string" ? target : target.party;

const EMPTY: ContractDraft = {
  title: "",
  hotelId: "",
  vendorName: "",
  amount: "",
  startDate: "",
  endDate: "",
  lineIds: [],
  notes: "",
};

export function draftFromContract(target: ContractTarget): ContractDraft {
  if (typeof target === "string") return EMPTY;
  const terms = {
    title: target.title,
    startDate: target.startDate ?? "",
    endDate: target.endDate ?? "",
    notes: target.internalNotes ?? "",
  };
  if (!isWithSupplier(target)) {
    return { ...EMPTY, ...terms, amount: rupeesFromMinor(target.amount.minor) };
  }
  const { hotelId, name } = target.supplier;
  return {
    ...terms,
    hotelId: hotelId ?? "",
    vendorName: hotelId ? "" : name,
    amount: rupeesFromMinor(target.cost.minor),
    lineIds: target.lines.map(({ id }) => id),
  };
}

const dayFault = (day: string): string | undefined =>
  day === "" || isIsoDate(day) ? undefined : "Choose a day, or leave it empty";

const isEmpty = (text: string): boolean => textOrNull(withoutNul(text)) === null;

export function checkContract(draft: ContractDraft, party: ContractParty): ContractErrors {
  const { title, hotelId, vendorName, amount, startDate, endDate } = draft;
  const endsFirst = isIsoDate(startDate) && isIsoDate(endDate) && endDate < startDate;
  return {
    title: isEmpty(title) ? "Say what it is for" : undefined,
    hotelId: party === "hotel" && hotelId === "" ? "Choose the hotel" : undefined,
    vendorName: party === "vendor" && isEmpty(vendorName) ? "Say who the vendor is" : undefined,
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

const supplierOf = (
  { hotelId, vendorName }: ContractDraft,
  party: "hotel" | "vendor",
): ContractSupplier =>
  party === "hotel" ? { party, hotelId } : { party, name: withoutNul(vendorName).trim() };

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
