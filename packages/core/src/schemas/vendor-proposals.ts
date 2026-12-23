import { z } from "zod";

import { isoDateTime, money, optionalText, storableText, uuid } from "./common";
import { vendorAmount } from "./vendor-quotes";

/*
 * What AMPM offers a family for one vendor's work (module H, TW-39, D-332), as the team works with it. A proposal is
 * written, shared and answered version by version, and each version is fixed once the family was shown it (AC-09.2).
 * What it costs AMPM is a model of its own, for those who may know it. The family's model is in
 * `client-vendor-proposals.ts`.
 */

/** Where one version stands (data-model §10). `shared` waits for the family. */
export const vendorProposalStatus = z.enum([
  "draft",
  "shared",
  "revision_requested",
  "accepted",
  "declined",
  "superseded",
  "withdrawn",
]);
export type VendorProposalStatus = z.infer<typeof vendorProposalStatus>;

/** The most things one proposal says are in the price. */
export const MAX_VENDOR_INCLUSIONS = 30;

const person = z.object({ id: uuid, name: z.string() }).strict();

const proposalFields = {
  id: uuid,
  /** The vendor on the wedding it is for. */
  optionId: uuid,
  versionNumber: z.number().int().positive(),
  title: z.string(),
  description: z.string().nullable(),
  /** What is in the price, one thing each. */
  inclusions: z.array(z.string()),
  /** What the family pays. */
  amount: money,
  /** The last day the offer stands; null when it has none. */
  validUntil: z.iso.date().nullable(),
  status: vendorProposalStatus,
  hasFile: z.boolean(),
  /** The line of the budget the price is for; null until it is shared. */
  budgetLine: z.object({ id: uuid, title: z.string() }).strict().nullable(),
  /** When the family was shown it, and by whom; null for a draft. */
  shared: z.object({ at: isoDateTime, by: person }).strict().nullable(),
  /** The question it is, or was, to the family; null for a draft. */
  approvalId: uuid.nullable(),
  /** What came of it with the family, in the words of whoever settled it; null while they have not answered. */
  answer: z
    .object({ at: isoDateTime, by: person, comment: z.string().nullable() })
    .strict()
    .nullable(),
  updatedAt: isoDateTime,
};

/** One version, as everybody of the team who reads proposals gets it. */
export const vendorProposal = z.object(proposalFields).strict();
export type VendorProposal = z.infer<typeof vendorProposal>;

/** The same for those who may know what it costs AMPM (RESTRICTED-FINANCE, A-4). */
export const vendorProposalWithCost = z
  .object({
    ...proposalFields,
    /** What AMPM pays for it; null while nobody has said. */
    cost: money.nullable(),
    margin: money.nullable(),
    marginPercent: z.number().nullable(),
    /** The vendor's quote it was built on; null for none. */
    quote: z.object({ id: uuid, versionNumber: z.number().int().positive() }).strict().nullable(),
  })
  .strict();
export type VendorProposalWithCost = z.infer<typeof vendorProposalWithCost>;

/**
 * One version in the model of whoever reads it: the cost is absent for who may not know it.
 *
 * @example
 * const cost = "cost" in proposal ? proposal.cost : null;
 */
export const vendorProposalItem = z.union([vendorProposalWithCost, vendorProposal]);
export type VendorProposalItem = z.infer<typeof vendorProposalItem>;

/** Every version of every proposal of a wedding, each vendor's newest first. */
export const vendorProposalList = z.object({ items: z.array(vendorProposalItem) }).strict();
export type VendorProposalList = z.infer<typeof vendorProposalList>;

const requestFields = {
  title: storableText().min(1, "Say what it is for").max(255),
  description: optionalText(10_000),
  inclusions: z
    .array(storableText().min(1).max(300))
    .max(MAX_VENDOR_INCLUSIONS, `${MAX_VENDOR_INCLUSIONS} at most`),
  amount: vendorAmount,
  validUntil: z.iso.date().nullable(),
  /** What it costs AMPM. Only for someone who may change AMPM's costs; anyone else is refused. */
  cost: vendorAmount.nullable(),
  /** The quote it is built on: one of the same vendor for the same work. As the cost, only for who may set it. */
  quoteId: uuid.nullable(),
};

/** Begin a version. It is the team's alone until it is shared, and a vendor's work has one draft at a time. */
export const vendorProposalCreateRequest = z
  .object({
    optionId: uuid,
    ...requestFields,
    description: requestFields.description.default(null),
    inclusions: requestFields.inclusions.default([]),
    validUntil: requestFields.validUntil.default(null),
    cost: requestFields.cost.optional(),
    quoteId: requestFields.quoteId.optional(),
  })
  .strict();
export type VendorProposalCreateRequest = z.infer<typeof vendorProposalCreateRequest>;
export type VendorProposalCreateInput = z.input<typeof vendorProposalCreateRequest>;

/** Change a draft. Only the fields sent change; a version the family was shown takes none of them (409). */
export const vendorProposalUpdateRequest = z
  .object(requestFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorProposalUpdateRequest = z.infer<typeof vendorProposalUpdateRequest>;

/**
 * Where the price goes in the budget: a line it has already, or a new one in a category. Proposals for the same line
 * are a choice between them, so the family's yes to one ends the question about the others.
 */
export const vendorProposalPlace = z.union([
  z.object({ lineId: uuid }).strict(),
  z.object({ categoryId: uuid }).strict(),
]);
export type VendorProposalPlace = z.infer<typeof vendorProposalPlace>;

/** Show a draft to the family and ask for their answer, by a day AMPM may choose. */
export const vendorProposalShareRequest = z
  .object({ budget: vendorProposalPlace, answerBy: z.iso.date().optional() })
  .strict();
export type VendorProposalShareRequest = z.infer<typeof vendorProposalShareRequest>;

/** The lines of the budget a vendor's price can go on, by name, and the categories a new one can have. */
export const vendorProposalPlaces = z
  .object({
    lines: z.array(
      z
        .object({
          id: uuid,
          title: z.string(),
          categoryName: z.string(),
          functionId: uuid.nullable(),
          /** A vendor's proposal for it waits for the family. */
          isDeciding: z.boolean(),
          /** The vendor whose price they said yes to on it; a price of another vendor goes on another line. */
          agreedWith: z.object({ optionId: uuid, vendorName: z.string() }).strict().nullable(),
        })
        .strict(),
    ),
    categories: z.array(z.object({ id: uuid, name: z.string() }).strict()),
  })
  .strict();
export type VendorProposalPlaces = z.infer<typeof vendorProposalPlaces>;
