import { z } from "zod";

import { isoDateTime, optionalText, uuid } from "./common";

/*
 * When a vendor is free (GP-21, D-328): what the vendor told AMPM of a run of days, who asked and when. INTERNAL,
 * never sent to a client. Nothing is deleted: days that were wrong, or that a vendor gives back, are changed.
 */

/** What a vendor said of the days. `tentative` is held for somebody, and not yet booked. */
export const vendorAvailabilityStatus = z.enum(["available", "tentative", "booked", "unavailable"]);
export type VendorAvailabilityStatus = z.infer<typeof vendorAvailabilityStatus>;

/** One run of days, both ends counted. */
export const vendorAvailabilityWindow = z
  .object({
    id: uuid,
    dateFrom: z.iso.date(),
    dateTo: z.iso.date(),
    status: vendorAvailabilityStatus,
    /** Who at the vendor said so, or where AMPM read it. */
    source: z.string().nullable(),
    note: z.string().nullable(),
    /** When AMPM last heard it, and who from the team did. The system keeps both. */
    verifiedAt: isoDateTime,
    verifiedBy: z.object({ id: uuid, name: z.string() }),
    /** Heard longer ago than `vendors.availability` allows: ask the vendor again before counting on it. */
    isStale: z.boolean(),
  })
  .strict();
export type VendorAvailabilityWindow = z.infer<typeof vendorAvailabilityWindow>;

/** Every run of days written down for a vendor that is not over yet, the soonest first. */
export const vendorAvailabilityList = z
  .object({ items: z.array(vendorAvailabilityWindow) })
  .strict();
export type VendorAvailabilityList = z.infer<typeof vendorAvailabilityList>;

const NOTE_MAX = 10_000;
export const VENDOR_DAYS_REFUSAL = "The last day cannot come before the first";

const windowFields = {
  dateFrom: z.iso.date(),
  dateTo: z.iso.date(),
  status: vendorAvailabilityStatus,
  source: optionalText(255),
  note: optionalText(NOTE_MAX),
};

/** Write down what a vendor said of some days. */
export const vendorAvailabilityCreateRequest = z
  .object({
    ...windowFields,
    source: windowFields.source.default(null),
    note: windowFields.note.default(null),
  })
  .strict()
  .refine(({ dateFrom, dateTo }) => dateFrom <= dateTo, {
    message: VENDOR_DAYS_REFUSAL,
    path: ["dateTo"],
  });
export type VendorAvailabilityCreateRequest = z.infer<typeof vendorAvailabilityCreateRequest>;
/** The same as a form sends it: who said so and the note may be left out. */
export type VendorAvailabilityCreateInput = z.input<typeof vendorAvailabilityCreateRequest>;

/**
 * Change what was written down. Only the fields sent change. Sending it at all says AMPM heard from the vendor
 * today, unless it only corrects the note.
 */
export const vendorAvailabilityUpdateRequest = z
  .object(windowFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorAvailabilityUpdateRequest = z.infer<typeof vendorAvailabilityUpdateRequest>;

/** What the windows written down for a vendor say of the days somebody asks about. */
export const vendorAvailabilityAnswer = z
  .object({
    status: vendorAvailabilityStatus,
    /** The oldest of what the answer rests on. */
    verifiedAt: isoDateTime,
    isStale: z.boolean(),
  })
  .strict();
export type VendorAvailabilityAnswer = z.infer<typeof vendorAvailabilityAnswer>;

/** How long AMPM counts on what a vendor said of its days (`vendors.availability`). */
export const vendorAvailabilityPolicy = z.object({
  /** After this many days, ask again. */
  maxAgeDays: z.number().int().min(1).max(365).default(30),
});
export type VendorAvailabilityPolicy = z.infer<typeof vendorAvailabilityPolicy>;
