import { z } from "zod";

import { clientApproval } from "./approvals";
import { isoDateTime, money, uuid } from "./common";
import { vendorOptionFunction } from "./vendor-options";
import { vendorCategoryName } from "./vendors";

/*
 * What AMPM offers a wedding's family for a vendor's work, as they read it (CP-27, D-332): every version they were
 * shown, with the price they pay. Never a draft, a quote, a cost or a margin. They answer through their approvals.
 */

/** Where a version stands for the family. */
export const clientVendorProposalStanding = z.enum([
  "waiting",
  "accepted",
  "declined",
  "changes_asked",
  "replaced",
  "withdrawn",
]);
export type ClientVendorProposalStanding = z.infer<typeof clientVendorProposalStanding>;

/** One version the family was shown. */
export const clientVendorProposal = z
  .object({
    id: uuid,
    /** The vendor on their wedding it is for: the id of a `clientVendorOption`. */
    optionId: uuid,
    vendor: z.object({ id: uuid, name: z.string() }).strict(),
    category: vendorCategoryName,
    /** Null when it is for the whole wedding. */
    function: vendorOptionFunction.nullable(),
    versionNumber: z.number().int().positive(),
    title: z.string(),
    description: z.string().nullable(),
    inclusions: z.array(z.string()),
    /** What they pay. */
    amount: money,
    validUntil: z.iso.date().nullable(),
    standing: clientVendorProposalStanding,
    hasFile: z.boolean(),
    sharedAt: isoDateTime,
    /** What they were asked and what they said; their answer goes to it. */
    approval: clientApproval,
  })
  .strict();
export type ClientVendorProposal = z.infer<typeof clientVendorProposal>;

/** Every version they were shown, each vendor's newest first. */
export const clientVendorProposalList = z.object({ items: z.array(clientVendorProposal) }).strict();
export type ClientVendorProposalList = z.infer<typeof clientVendorProposalList>;
