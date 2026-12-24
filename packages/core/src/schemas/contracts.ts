import { z } from "zod";

import { MAX_BUDGET_AMOUNT, budgetLineStatus } from "./budget";
import { isoDateTime, money, storableText, uuid } from "./common";
import { contractStatus } from "./contract-status";

/*
 * A wedding's contracts (module G, phase 2 slice 3c, D-324): the one with the client, and those with the
 * hotels and vendors AMPM buys from. They are two models, because they are two audiences: what the client pays
 * is a client's figure, and what AMPM pays a hotel or a vendor is never one (A-4). Both are the team's to read;
 * the family's own page comes with their papers.
 */

/** The most contracts one wedding holds: they are read whole. */
export const MAX_WEDDING_CONTRACTS = 100;
/** The most lines of the budget one contract covers. */
export const MAX_CONTRACT_LINES = 100;

/** The signed paper, or the draft of it before that; opened through a link of its own. */
export const contractFile = z.object({
  id: uuid,
  versionNumber: z.number().int(),
  addedAt: isoDateTime,
});
export type ContractFile = z.infer<typeof contractFile>;

const contractFields = {
  id: uuid,
  title: z.string(),
  startDate: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
  status: contractStatus,
  /** The day the last of the two sides signed; null until then. */
  signedAt: z.iso.date().nullable(),
  file: contractFile.nullable(),
  /** Why it was ended; null while it stands. */
  endReason: z.string().nullable(),
  internalNotes: z.string().nullable(),
  updatedAt: isoDateTime,
};

/** AMPM's contract with the client, for the team that may read it (permission-matrix §5.7). */
export const clientContract = z.object({
  ...contractFields,
  party: z.literal("client"),
  client: z.object({ id: uuid, name: z.string() }),
  /** What the client pays AMPM. */
  amount: money,
});
export type ClientContract = z.infer<typeof clientContract>;

/** A line of the budget a contract pays for. */
export const contractLine = z.object({
  id: uuid,
  title: z.string(),
  status: budgetLineStatus,
});
export type ContractLine = z.infer<typeof contractLine>;

/** Who a contract or an invoice is with, as it was written. */
export const supplierNamed = z.object({
  /** The hotel; null for a vendor. */
  hotelId: uuid.nullable(),
  /** The vendor of this wedding, as its team works with it (D-335); null for a hotel, and for one named by hand. */
  optionId: uuid.nullable(),
  name: z.string(),
});
export type SupplierNamed = z.infer<typeof supplierNamed>;

/** AMPM's contract with a hotel or a vendor. RESTRICTED-FINANCE: none of it ever reaches a client. */
export const supplierContract = z.object({
  ...contractFields,
  party: z.enum(["hotel", "vendor"]),
  supplier: supplierNamed,
  /** What AMPM pays them. */
  cost: money,
  /** The client's enquiry with that hotel, whose "Contract signed" step it completes. */
  enquiryId: uuid.nullable(),
  /** What it pays for. Signing it settles their amounts. */
  lines: z.array(contractLine),
});
export type SupplierContract = z.infer<typeof supplierContract>;

export const clientContractList = z.object({ items: z.array(clientContract) });
export type ClientContractList = z.infer<typeof clientContractList>;
export const supplierContractList = z.object({ items: z.array(supplierContract) });
export type SupplierContractList = z.infer<typeof supplierContractList>;

/** A contract of either kind, told apart by who it is with. */
export const weddingContract = z.discriminatedUnion("party", [clientContract, supplierContract]);
export type WeddingContract = z.infer<typeof weddingContract>;

const contractAmount = money.refine(
  ({ minor }) => minor >= 0 && minor <= MAX_BUDGET_AMOUNT,
  "Enter an amount of zero or more",
);
const day = z.iso.date("Enter a day");
const notes = storableText()
  .max(10_000)
  .nullable()
  .transform((text) => text || null);

const termFields = {
  title: storableText().min(1, "Give the contract a name").max(255),
  startDate: day.nullable(),
  endDate: day.nullable(),
  internalNotes: notes,
};

const hasDaysInOrder = ({
  startDate,
  endDate,
}: {
  readonly startDate?: string | null | undefined;
  readonly endDate?: string | null | undefined;
}): boolean => !startDate || !endDate || endDate >= startDate;
export const CONTRACT_DAYS_MESSAGE = "It can’t end before it starts";
const DAYS_IN_ORDER = { path: ["endDate"], message: CONTRACT_DAYS_MESSAGE };

const newTerms = {
  ...termFields,
  startDate: termFields.startDate.default(null),
  endDate: termFields.endDate.default(null),
  internalNotes: termFields.internalNotes.default(null),
};

const isSomeChange = (request: object): boolean => Object.keys(request).length > 0;
const NO_CHANGE = "Nothing to change";

/** Write a contract with the wedding's own client. */
export const clientContractCreateRequest = z
  .object({ ...newTerms, amount: contractAmount })
  .strict()
  .refine(hasDaysInOrder, DAYS_IN_ORDER);
export type ClientContractCreateRequest = z.infer<typeof clientContractCreateRequest>;
export type ClientContractCreateInput = z.input<typeof clientContractCreateRequest>;

/** Change it. Only the fields sent change; the terms of a signed one never do. */
export const clientContractUpdateRequest = z
  .object({ ...termFields, amount: contractAmount })
  .partial()
  .strict()
  .refine(isSomeChange, NO_CHANGE)
  .refine(hasDaysInOrder, DAYS_IN_ORDER);
export type ClientContractUpdateRequest = z.infer<typeof clientContractUpdateRequest>;
export type ClientContractUpdateInput = z.input<typeof clientContractUpdateRequest>;

/**
 * One of the wedding's hotels, one of its vendors, or somebody who is on no list of AMPM's, by name. A contract with
 * a vendor of the wedding is what moves that vendor on (D-335).
 */
export const contractSupplier = z.union([
  z.object({ party: z.literal("hotel"), hotelId: uuid }).strict(),
  z.object({ party: z.literal("vendor"), optionId: uuid }).strict(),
  z
    .object({
      party: z.literal("vendor"),
      name: storableText().min(1, "Say who the vendor is").max(255),
    })
    .strict(),
]);
export type ContractSupplier = z.infer<typeof contractSupplier>;

const coveredLines = z
  .array(uuid)
  .max(MAX_CONTRACT_LINES)
  .refine((ids) => new Set(ids).size === ids.length, "Each line once");

const supplierFields = {
  supplier: contractSupplier,
  cost: contractAmount,
  /** Every line it pays for: those left out are taken off it. */
  lineIds: coveredLines,
};

/** Write a contract with a hotel or a vendor, and say which lines of the budget it pays for. */
export const supplierContractCreateRequest = z
  .object({ ...newTerms, ...supplierFields, lineIds: coveredLines.default([]) })
  .strict()
  .refine(hasDaysInOrder, DAYS_IN_ORDER);
export type SupplierContractCreateRequest = z.infer<typeof supplierContractCreateRequest>;
export type SupplierContractCreateInput = z.input<typeof supplierContractCreateRequest>;

/** Change it. Who it is with, its days and its cost stand once it is signed; its lines and notes do not. */
export const supplierContractUpdateRequest = z
  .object({ ...termFields, ...supplierFields })
  .partial()
  .strict()
  .refine(isSomeChange, NO_CHANGE)
  .refine(hasDaysInOrder, DAYS_IN_ORDER);
export type SupplierContractUpdateRequest = z.infer<typeof supplierContractUpdateRequest>;
export type SupplierContractUpdateInput = z.input<typeof supplierContractUpdateRequest>;

/** Move a contract on. Signing one says when; ending one says why. */
export const contractMoveRequest = z.discriminatedUnion("to", [
  z.object({ to: z.literal("sent") }).strict(),
  z.object({ to: z.literal("signed"), signedAt: day }).strict(),
  z.object({ to: z.literal("active") }).strict(),
  z.object({ to: z.literal("completed") }).strict(),
  z
    .object({
      to: z.literal("terminated"),
      reason: storableText().min(1, "Say why it ends").max(1000),
    })
    .strict(),
]);
export type ContractMoveRequest = z.infer<typeof contractMoveRequest>;
