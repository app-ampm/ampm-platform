import type { ContractSupplier, SupplierContract } from "@ampm/core";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * Who a contract or an invoice is with, as their forms hold it (D-324, D-325, D-335): one of the wedding's hotels, one
 * of the vendors its family chose, or somebody on no list, by name. No fetching, no rendering.
 */

/** The choice that the vendor is none of the wedding's: it is written by name instead. */
export const SOMEONE_ELSE = "else";

export interface SupplierDraft {
  readonly hotelId: string;
  /** The vendor's place on the wedding, `SOMEONE_ELSE`, or nothing until one is chosen. */
  readonly optionId: string;
  readonly vendorName: string;
}

/** The fields that can be wrong, with their labels, in the order both forms show them. */
export const SUPPLIER_LABELS = {
  hotelId: "Hotel",
  optionId: "Vendor",
  vendorName: "Vendor’s name",
} as const;
export type SupplierField = keyof typeof SUPPLIER_LABELS;

export const NO_SUPPLIER: SupplierDraft = { hotelId: "", optionId: "", vendorName: "" };

export function draftFromSupplier({
  hotelId,
  optionId,
  name,
}: SupplierContract["supplier"]): SupplierDraft {
  if (hotelId !== null) return { ...NO_SUPPLIER, hotelId };
  if (optionId !== null) return { ...NO_SUPPLIER, optionId };
  return { ...NO_SUPPLIER, optionId: SOMEONE_ELSE, vendorName: name };
}

const isOneOfTheirs = (optionId: string): boolean => optionId !== "" && optionId !== SOMEONE_ELSE;

/**
 * What is wrong with it. `hasVendors` says whether there are vendors of the wedding's to choose from; without any,
 * the form asks for the name straight away.
 */
export function checkSupplier(
  { hotelId, optionId, vendorName }: SupplierDraft,
  party: ContractSupplier["party"],
  hasVendors: boolean,
): Record<SupplierField, string | undefined> {
  const isVendor = party === "vendor";
  const isUnchosen = isVendor && optionId === "" && hasVendors;
  const needsName = isVendor && !isUnchosen && !isOneOfTheirs(optionId);
  return {
    hotelId: party === "hotel" && hotelId === "" ? "Choose the hotel" : undefined,
    optionId: isUnchosen ? "Choose the vendor" : undefined,
    vendorName:
      needsName && textOrNull(withoutNul(vendorName)) === null
        ? "Say who the vendor is"
        : undefined,
  };
}

export function supplierOf(
  { hotelId, optionId, vendorName }: SupplierDraft,
  party: ContractSupplier["party"],
): ContractSupplier {
  if (party === "hotel") return { party, hotelId };
  if (isOneOfTheirs(optionId)) return { party, optionId };
  return { party, name: withoutNul(vendorName).trim() };
}
