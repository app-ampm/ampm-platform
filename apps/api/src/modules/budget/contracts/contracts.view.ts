import type {
  ClientContract,
  ClientContractUpdateRequest,
  ContractSupplier,
  SupplierContract,
  SupplierContractUpdateRequest,
} from "@ampm/core";

import { moneyToDecimalString, toClientMoney, toInternalMoney } from "../../../common/money.js";
import { isoDay } from "../../../db/stored-times.js";
import type { ContractData, ContractRow } from "./contracts.repository.js";

/*
 * One serialiser per kind of contract (A-4, D-324): what a client pays leaves as a client's amount, and what
 * AMPM pays a hotel or a vendor as an internal one, in a model that says so.
 */

const dayOf = (date: Date | null): string | null => (date === null ? null : isoDay(date));

const shared = (row: ContractRow) => ({
  id: row.id,
  title: row.title,
  startDate: dayOf(row.startDate),
  endDate: dayOf(row.endDate),
  status: row.status,
  signedAt: dayOf(row.signedAt),
  file: row.document && {
    id: row.document.id,
    versionNumber: row.document.versionNumber,
    addedAt: row.document.createdAt.toISOString(),
  },
  endReason: row.endReason,
  internalNotes: row.internalNotes,
  updatedAt: row.updatedAt.toISOString(),
});

/** AMPM's contract with the wedding's client. */
export const toClientContract = (row: ContractRow): ClientContract => ({
  ...shared(row),
  party: "client",
  client: row.project.account,
  amount: toClientMoney(row.amount),
});

/** Who a contract with a hotel or a vendor is with, by name. */
export const supplierName = (row: Pick<ContractRow, "hotel" | "vendorName">): string =>
  row.hotel?.name ?? row.vendorName ?? "";

/** One with a hotel or a vendor. */
export const toSupplierContract = (row: ContractRow): SupplierContract => ({
  ...shared(row),
  party: row.partyType === "hotel" ? "hotel" : "vendor",
  supplier: { hotelId: row.hotelId, name: supplierName(row) },
  cost: toInternalMoney(row.amount),
  enquiryId: row.hotelEnquiryId,
  lines: row.lines.map(({ id, title, status }) => ({ id, title, status })),
});

/** Who it is with, in the one column that kind has. */
export const supplierColumns = (
  supplier: ContractSupplier,
): Pick<ContractData, "hotelId" | "vendorName"> =>
  supplier.party === "hotel"
    ? { hotelId: supplier.hotelId, vendorName: null }
    : { hotelId: null, vendorName: supplier.name };

/** A change of either kind of contract, with its one amount under one name. */
export type TermsChange = Omit<ClientContractUpdateRequest, "amount"> &
  Pick<SupplierContractUpdateRequest, "supplier"> & {
    readonly amount?: ClientContractUpdateRequest["amount"];
  };

/** The fields of a change as they are stored; one that is not sent stays out. */
export const toStored = ({ amount, supplier, ...rest }: TermsChange): Partial<ContractData> => ({
  ...rest,
  ...(amount === undefined ? {} : { amount: moneyToDecimalString(amount) }),
  ...(supplier === undefined ? {} : supplierColumns(supplier)),
});

/** A stored contract as a change would write it, for what the change changes. */
export const asStored = (row: ContractRow): ContractData => ({
  title: row.title,
  amount: row.amount.toFixed(2),
  startDate: dayOf(row.startDate),
  endDate: dayOf(row.endDate),
  internalNotes: row.internalNotes,
  hotelId: row.hotelId,
  vendorName: row.vendorName,
});
