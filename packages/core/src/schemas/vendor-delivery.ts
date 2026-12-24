import { z } from "zod";

import { CLOCK_TIME } from "../clock-times";
import { indiaDay } from "../dates";
import { isoDateTime, money, optionalText, page, storableText, uuid } from "./common";
import { dueFault } from "./tasks";
import { vendorOptionFunction, vendorWedding, type VendorAssignmentStatus } from "./vendor-options";

/*
 * What a wedding's vendor brings, and when it is finished (module H, TW-63, D-335): the team's own list. No family
 * reads any of it. What AMPM pays the vendor is a contract and an invoice like any other, in `contracts.ts` and
 * `wedding-bills.ts`; this file only adds them up for the vendor's own page.
 */

/** Where one thing a vendor brings stands (permission-matrix §7, "Vendor deliverable"). */
export const vendorDeliverableStatus = z.enum([
  "pending",
  "in_progress",
  "delivered",
  "accepted",
  "rejected",
]);
export type VendorDeliverableStatus = z.infer<typeof vendorDeliverableStatus>;

/** The most one vendor brings to one wedding: they are read whole. */
export const MAX_VENDOR_DELIVERABLES = 100;

const person = z.object({ id: uuid, name: z.string() }).strict();
const done = z.object({ at: isoDateTime, by: person }).strict();

/** One thing a vendor brings, as the team follows it. */
export const vendorDeliverable = z
  .object({
    id: uuid,
    title: z.string(),
    /** The function it is for; null when it is for none of them in particular. */
    function: vendorOptionFunction.nullable(),
    dueDate: z.iso.date().nullable(),
    /** "HH:MM" on that day; null when no time was given. */
    dueTime: z.string().nullable(),
    status: vendorDeliverableStatus,
    notes: z.string().nullable(),
    /** Who saw it arrive; null until it has. */
    delivered: done.nullable(),
    /** Who found it right; null until somebody has. */
    accepted: done.nullable(),
    /** What the vendor has to put right; null unless it was sent back. */
    toPutRight: z.string().nullable(),
    updatedAt: isoDateTime,
  })
  .strict();
export type VendorDeliverable = z.infer<typeof vendorDeliverable>;

/** Everything a vendor of a wedding brings, the soonest due first, and when it was finished. */
export const vendorDelivery = z
  .object({
    items: z.array(vendorDeliverable),
    /** Who said the vendor is finished, and when; null until then. */
    finished: done.nullable(),
  })
  .strict();
export type VendorDelivery = z.infer<typeof vendorDelivery>;

const deliverableFields = {
  title: storableText().min(1, "Say what they bring").max(255),
  functionId: uuid.nullable(),
  dueDate: z.iso.date().nullable(),
  dueTime: z.string().regex(CLOCK_TIME, "Enter a time, such as 19:30").nullable(),
  notes: optionalText(10_000),
};

/** Add something a vendor brings. Only its name must be given. */
export const vendorDeliverableCreateRequest = z
  .object({
    ...deliverableFields,
    functionId: deliverableFields.functionId.default(null),
    dueDate: deliverableFields.dueDate.default(null),
    dueTime: deliverableFields.dueTime.default(null),
    notes: deliverableFields.notes.default(null),
  })
  .strict()
  .superRefine(({ dueDate, dueTime }, ctx) => {
    const fault = dueFault(dueDate, dueTime);
    if (fault) ctx.addIssue({ code: "custom", path: [fault.path], message: fault.message });
  });
export type VendorDeliverableCreateRequest = z.infer<typeof vendorDeliverableCreateRequest>;
export type VendorDeliverableCreateInput = z.input<typeof vendorDeliverableCreateRequest>;

/** Change it. Only the fields sent change. */
export const vendorDeliverableUpdateRequest = z
  .object(deliverableFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorDeliverableUpdateRequest = z.infer<typeof vendorDeliverableUpdateRequest>;

/** Move it on. Sending it back says what to put right. */
export const vendorDeliverableMoveRequest = z.discriminatedUnion("to", [
  z.object({ to: z.literal("in_progress") }).strict(),
  z.object({ to: z.literal("delivered") }).strict(),
  z.object({ to: z.literal("accepted") }).strict(),
  z
    .object({
      to: z.literal("rejected"),
      reason: storableText().min(1, "Say what they should put right").max(2000),
    })
    .strict(),
]);
export type VendorDeliverableMoveRequest = z.infer<typeof vendorDeliverableMoveRequest>;

/** Whether the wedding's family sees whom to ring at this vendor: AMPM's choice, case by case (Q4). */
export const vendorContactSharingRequest = z.object({ isShared: z.boolean() }).strict();
export type VendorContactSharingRequest = z.infer<typeof vendorContactSharingRequest>;

/** A deliverable whose day has gone and that has not come. A time of day is not looked at: the day is what counts. */
export function isDeliverableLate(
  { status, dueDate }: Pick<VendorDeliverable, "status" | "dueDate">,
  now: Date,
): boolean {
  if (dueDate === null || status === "delivered" || status === "accepted") return false;
  return dueDate < indiaDay(now);
}

/**
 * Why a vendor can't be called finished yet; null when it can. The screen says it, and the API refuses with it.
 *
 * @example
 * vendorFinishFault("delivering", ["accepted", "delivered"]); // "One of the things they bring isn’t accepted yet"
 */
export function vendorFinishFault(
  status: VendorAssignmentStatus,
  deliverables: readonly VendorDeliverableStatus[],
): string | null {
  if (status === "completed") return "They are finished already";
  if (status === "cancelled" || status === "declined") return "They are off the wedding";
  if (deliverables.length === 0) return "Add what they bring first, and accept it once it has come";
  const open = deliverables.filter((standing) => standing !== "accepted").length;
  if (open === 1) return "One of the things they bring isn’t accepted yet";
  if (open > 1) return `${open} of the things they bring aren’t accepted yet`;
  // Everything is accepted, so the only thing that can be missing is the signed contract.
  return status === "delivering" ? null : "Their contract isn’t signed yet";
}

/* ---- The vendor's own page: what AMPM agreed with it, over its weddings ---- */

/** Whether AMPM has a contract with a vendor for a wedding: none, one still to be signed, or a signed one. */
export const vendorPaperStanding = z.enum(["none", "unsigned", "signed"]);
export type VendorPaperStanding = z.infer<typeof vendorPaperStanding>;

const contracted = vendorWedding.extend({
  contract: vendorPaperStanding,
  /** What the signed contracts come to; null while none is signed. RESTRICTED-FINANCE. */
  cost: money.nullable(),
});
const contractedAndPaid = contracted.extend({
  /** What AMPM has paid of the vendor's invoices for it. RESTRICTED-FINANCE. */
  paid: money,
});

/**
 * One of a vendor's weddings on its own page: the model of whoever reads it. Who may not read AMPM's contracts gets
 * neither the contract nor its amount, and who may not read its invoices no payment.
 *
 * @example
 * const paid = "paid" in wedding ? wedding.paid : undefined;
 */
export const vendorWeddingItem = z.union([contractedAndPaid, contracted, vendorWedding]);
export type VendorWeddingItem = z.infer<typeof vendorWeddingItem>;

/** The newest wedding first, of those its reader reaches. */
export const vendorWeddingPage = page(vendorWeddingItem);
export type VendorWeddingPage = z.infer<typeof vendorWeddingPage>;

/** The most vendors one question about their work names: a page of the list. */
export const VENDOR_WORK_AT_ONCE = 100;

/** Which vendors the list asks about, as `ids=a,b,c`. */
export const vendorWorkQuery = z.object({
  ids: z
    .string()
    .transform((text) => [...new Set(text.split(",").filter(Boolean))])
    .pipe(z.array(uuid).min(1).max(VENDOR_WORK_AT_ONCE)),
});
export type VendorWorkQuery = z.infer<typeof vendorWorkQuery>;

/** What a vendor does for AMPM, for the list of vendors: only for who reads every wedding's. */
export const vendorWorkSummary = z
  .object({
    vendorId: uuid,
    /** The weddings whose families chose it, those over included. */
    weddings: z.number().int().nonnegative(),
    /** The next one it works at, from today on; null when there is none. */
    next: z
      .object({ wedding: person, date: z.iso.date(), contract: vendorPaperStanding })
      .strict()
      .nullable(),
  })
  .strict();
export type VendorWorkSummary = z.infer<typeof vendorWorkSummary>;

/** One for each vendor asked about that there is. */
export const vendorWorkList = z.object({ items: z.array(vendorWorkSummary) }).strict();
export type VendorWorkList = z.infer<typeof vendorWorkList>;
