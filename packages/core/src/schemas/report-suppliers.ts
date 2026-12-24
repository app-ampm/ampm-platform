import { z } from "zod";

import { cursorQuery, isoDateTime, money, uuid } from "./common";
import { hotelEnquiryOutcome, hotelEnquiryStatus } from "./consultancy";
import { reportPage } from "./reports";
import { vendorPaperStanding } from "./vendor-delivery";
import { vendorAssignmentStatus } from "./vendor-options";

/*
 * The reports on those AMPM works with (TW-83, permission-matrix §5.16, D-342): the vendors of its weddings, and what
 * clients ask of hotels. Neither says what AMPM pays: a vendor's bills are a word, and what a hotel agreed with AMPM is
 * only in the file of whoever may take it.
 */

const count = z.number().int().nonnegative();
const day = z.iso.date();
const namedWedding = z.object({ id: uuid, name: z.string() }).strict();

/* ---- The vendors of the weddings ---- */

/** Where AMPM stands with a vendor's bills on a wedding: the word for all of them. */
export const vendorPaymentStanding = z.enum(["none", "to_pay", "late", "part_paid", "paid"]);
export type VendorPaymentStanding = z.infer<typeof vendorPaymentStanding>;

export const vendorReportRow = z
  .object({
    /** The vendor on the wedding, for one kind of work. */
    id: uuid,
    wedding: namedWedding,
    vendor: namedWedding,
    category: z.string(),
    /** What it is for; null for the whole wedding. */
    function: z.string().nullable(),
    status: vendorAssignmentStatus.exclude(["cancelled", "declined"]),
    contract: vendorPaperStanding,
    /** What it brings: how many things, how many AMPM has accepted, and how many are past their day. */
    brings: z.object({ total: count, accepted: count, late: count }).strict(),
    payment: vendorPaymentStanding,
  })
  .strict();
export type VendorReportRow = z.infer<typeof vendorReportRow>;

export const vendorReport = reportPage(
  vendorReportRow,
  z
    .object({
      vendors: count,
      /** Those the family chose, and of them those with a signed contract. */
      chosen: count,
      signed: count,
      /** With something they bring past its day, and with a bill of theirs past its day. */
      withLate: count,
      latePayments: count,
    })
    .strict(),
);
export type VendorReport = z.infer<typeof vendorReport>;

/* ---- What clients ask of hotels ---- */

const requestFilters = {
  /** Sent from this day, and up to this one, by India's calendar. */
  from: day.optional(),
  to: day.optional(),
};
export const hotelRequestReportFilters = z.object(requestFilters).strict();
export type HotelRequestReportFilters = z.infer<typeof hotelRequestReportFilters>;
export const hotelRequestReportQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  ...requestFilters,
});
export type HotelRequestReportQuery = z.infer<typeof hotelRequestReportQuery>;

export const hotelRequestReportRow = z
  .object({
    /** The enquiry's own id. */
    id: uuid,
    client: z.string(),
    /** Null until the client has a wedding with AMPM. */
    wedding: namedWedding.nullable(),
    hotel: z.string(),
    sentAt: isoDateTime,
    status: hotelEnquiryStatus.exclude(["draft"]),
    /** How it ended; null while it has not. */
    outcome: hotelEnquiryOutcome.nullable(),
    /** Who at AMPM has it; null while nobody does. */
    holder: z.string().nullable(),
    /** Hours until the client first heard from AMPM about it; null until then. */
    hoursToReply: count.nullable(),
    visits: z.object({ held: count, next: isoDateTime.nullable() }).strict(),
    /** The last price the client was offered, and whether they took it; null before the first. */
    offer: z.object({ amount: money, isAccepted: z.boolean() }).strict().nullable(),
    /** The steps of its booking: how many there are, how many are done, and how many are past their day. */
    steps: z.object({ total: count, done: count, late: count }).strict(),
  })
  .strict();
export type HotelRequestReportRow = z.infer<typeof hotelRequestReportRow>;

export const hotelRequestReport = reportPage(
  hotelRequestReportRow,
  z
    .object({
      requests: count,
      /** How far they got: a hotel visited, a price offered, that price accepted, and the hotel booked. */
      visited: count,
      offered: count,
      accepted: count,
      booked: count,
      /** How many hours a client usually waits to hear back: as many waited longer as waited less. */
      usualHoursToReply: count.nullable(),
    })
    .strict(),
);
export type HotelRequestReport = z.infer<typeof hotelRequestReport>;
