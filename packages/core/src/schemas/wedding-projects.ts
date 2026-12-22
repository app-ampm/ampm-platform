import { z } from "zod";

import { errors } from "../errors";
import { hotelEnquiryStatus } from "./consultancy";
import { cursorQuery, isoDateTime, page, storableText, uuid } from "./common";
import { serviceAgreementStatus } from "./service-agreements";

/*
 * Contracts for wedding projects as staff work them (Module E, phase 2 slice 1a, D-304): the list
 * (TW-30), creating one (TW-31) and one wedding's record (TW-32). Every field here is CLIENT or INTERNAL
 * class; the one restricted field, `internalNotes`, is present only for a reader whose role reads it.
 * The family's own views are a separate, narrower contract (CP-20, CP-21).
 */

/**
 * The feature switch (`feature.flags`) that opens the wedding workspace. Absent or false, every wedding
 * route answers 404, so the code can be live before AMPM starts using it.
 */
export const WEDDINGS_FEATURE = "weddings";

/** Where a wedding stands (permission-matrix §7, "Wedding project"). */
export const weddingProjectStatus = z.enum([
  "setup",
  "planning",
  "approvals",
  "pre_production",
  "ready",
  "live",
  "closure",
  "closed",
  "on_hold",
]);
export type WeddingProjectStatus = z.infer<typeof weddingProjectStatus>;

/**
 * The ways the weddings list is looked at (TW-30): what is still to come, what is being closed, and what
 * is over. Together they hold every status once.
 */
export const weddingProjectView = z.enum(["coming_up", "closing", "finished"]);
export type WeddingProjectView = z.infer<typeof weddingProjectView>;

export const WEDDING_VIEW_STATUSES: Readonly<
  Record<WeddingProjectView, readonly WeddingProjectStatus[]>
> = {
  coming_up: ["setup", "planning", "approvals", "pre_production", "ready", "live", "on_hold"],
  closing: ["closure"],
  finished: ["closed"],
};

/** A wedding's code: `AMPM`, the year it was created (UTC) and its number, three digits at least. */
export const WEDDING_CODE = /^AMPM-\d{4}-\d{3,}$/;

/**
 * A wedding's code from its creation year and the number the sequence `wedding_project_code_seq` drew.
 * The year is when AMPM created it, not when the wedding is, so moving the date never changes the code;
 * the sequence never resets, so the number alone is unique.
 *
 * @example
 * weddingCode(2026, 14); // "AMPM-2026-014"
 */
export function weddingCode(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) {
    throw errors.internal("A wedding code needs a four-digit year");
  }
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw errors.internal("A wedding code needs a whole number from 1");
  }
  return `AMPM-${year}-${String(sequence).padStart(3, "0")}`;
}

/** Whether a name is a time zone this runtime knows ("Asia/Kolkata"). */
function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

const isoDate = z.iso.date();
const weddingName = storableText().min(1).max(255);
const guestEstimate = z.number().int().min(0).max(100_000);
const timezone = z.string().max(64).refine(isTimeZone, "Choose a time zone, such as Asia/Kolkata");

const DATES_IN_ORDER = {
  message: "The last day can't be before the first day",
  path: ["dateTo"],
};

/**
 * The account's records a new wedding takes with it, by id. Leaving `link` out of the create request
 * takes every one that belongs to no wedding yet; an empty list takes none of that kind.
 */
export const weddingProjectLinkChoice = z
  .object({
    savedHotelIds: z.array(uuid).max(500),
    enquiryIds: z.array(uuid).max(500),
    serviceAgreementIds: z.array(uuid).max(500),
  })
  .strict();
export type WeddingProjectLinkChoice = z.infer<typeof weddingProjectLinkChoice>;

/** Create a wedding (TW-31). Only the account, the name, the dates and the lead must be given. */
export const weddingProjectCreateRequest = z
  .object({
    accountId: uuid,
    name: weddingName,
    dateFrom: isoDate,
    dateTo: isoDate,
    datesTentative: z.boolean().default(true),
    projectLeadUserId: uuid,
    destinationId: uuid.nullable().default(null),
    primaryHotelId: uuid.nullable().default(null),
    guestEstimate: guestEstimate.nullable().default(null),
    timezone: timezone.default("Asia/Kolkata"),
    /** One of the account's agreements; it is linked to the wedding like the rest. */
    primaryServiceAgreementId: uuid.nullable().default(null),
    link: weddingProjectLinkChoice.optional(),
  })
  .strict()
  .refine((request) => request.dateTo >= request.dateFrom, DATES_IN_ORDER);
export type WeddingProjectCreateRequest = z.infer<typeof weddingProjectCreateRequest>;
/** The same as a form sends it: what has a default may be left out. */
export type WeddingProjectCreateInput = z.input<typeof weddingProjectCreateRequest>;

/** How many of the account's records the new wedding took with it. */
export const weddingProjectLinkedCounts = z.object({
  savedHotels: z.number().int().nonnegative(),
  enquiries: z.number().int().nonnegative(),
  serviceAgreements: z.number().int().nonnegative(),
  bookingMilestones: z.number().int().nonnegative(),
});
export type WeddingProjectLinkedCounts = z.infer<typeof weddingProjectLinkedCounts>;

export const weddingProjectCreateResponse = z.object({
  projectId: uuid,
  code: z.string(),
  linked: weddingProjectLinkedCounts,
});
export type WeddingProjectCreateResponse = z.infer<typeof weddingProjectCreateResponse>;

/**
 * Edit a wedding. Only the fields sent change. Its account, code, currency and status are not here: the
 * first three are fixed when it is created, and a status moves through its own route.
 */
export const weddingProjectUpdateRequest = z
  .object({
    name: weddingName,
    dateFrom: isoDate,
    dateTo: isoDate,
    datesTentative: z.boolean(),
    projectLeadUserId: uuid,
    destinationId: uuid.nullable(),
    primaryHotelId: uuid.nullable(),
    guestEstimate: guestEstimate.nullable(),
    guestEstimateConfirmed: z.boolean(),
    timezone,
    primaryServiceAgreementId: uuid.nullable(),
    /** RESTRICTED-NOTES: refused (403) from a role that may not write them. */
    internalNotes: storableText()
      .max(10_000)
      .nullable()
      .transform((text) => (text === "" ? null : text)),
  })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change")
  .refine(
    ({ dateFrom, dateTo }) => dateFrom === undefined || dateTo === undefined || dateTo >= dateFrom,
    DATES_IN_ORDER,
  );
export type WeddingProjectUpdateRequest = z.infer<typeof weddingProjectUpdateRequest>;

/** The longest reason for a hold, and the longest message the family may be left beside it. */
export const WEDDING_HOLD_REASON_MAX = 255;
export const WEDDING_HOLD_MESSAGE_MAX = 500;

/**
 * Put a wedding on hold (matrix §7, D-307). `reason` is the team's own and never leaves it; `clientMessage`
 * is what the family reads in their app while it lasts, and may be left out.
 */
export const weddingHoldRequest = z
  .object({
    reason: storableText().min(1).max(WEDDING_HOLD_REASON_MAX),
    clientMessage: storableText()
      .max(WEDDING_HOLD_MESSAGE_MAX)
      .nullable()
      .default(null)
      .transform((text) => (text === "" ? null : text)),
  })
  .strict();
export type WeddingHoldRequest = z.infer<typeof weddingHoldRequest>;
/** The same as a form sends it: the message may be left out. */
export type WeddingHoldInput = z.input<typeof weddingHoldRequest>;

/**
 * What a family is told when they change something on a wedding that takes no change (D-307): the API's 409
 * says it in these words, so the app can show them as they are.
 *
 * @example
 * if (error.message === WEDDING_REFUSALS.onHold) toast.show({ title: error.message });
 */
export const WEDDING_REFUSALS = {
  onHold: "Your wedding is on hold, so nothing can change until we start again.",
  closed: "Your wedding is closed, so nothing can change here now.",
} as const;

const named = z.object({ id: uuid, name: z.string() });

/** One row of the weddings list (TW-30). */
export const weddingProjectSummary = z.object({
  id: uuid,
  code: z.string(),
  name: z.string(),
  status: weddingProjectStatus,
  account: named,
  dateFrom: isoDate,
  dateTo: isoDate,
  datesTentative: z.boolean(),
  destination: named.nullable(),
  projectLead: named,
});
export type WeddingProjectSummary = z.infer<typeof weddingProjectSummary>;

/** One wedding as staff read it (TW-32). `internalNotes` is absent for a role that may not read them. */
export const weddingProjectStaffView = weddingProjectSummary.extend({
  primaryHotel: named.nullable(),
  guestEstimate: z.number().int().nullable(),
  guestEstimateConfirmed: z.boolean(),
  timezone: z.string(),
  currency: z.string(),
  primaryServiceAgreementId: uuid.nullable(),
  internalNotes: z.string().nullable().optional(),
  /** While it is on hold: the team's reason, what the family was told, and where it goes back to. */
  hold: z
    .object({
      reason: z.string(),
      clientMessage: z.string().nullable(),
      statusBefore: weddingProjectStatus,
    })
    .nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type WeddingProjectStaffView = z.infer<typeof weddingProjectStaffView>;

/**
 * A wedding as its own family reads it (D-307). `holdMessage` is what AMPM left them while it is on hold;
 * the team's reason is not here, and that there is one is not said either.
 */
export const clientWeddingView = z.object({
  id: uuid,
  name: z.string(),
  status: weddingProjectStatus,
  holdMessage: z.string().nullable(),
});
export type ClientWeddingView = z.infer<typeof clientWeddingView>;

/** The signed-in client's weddings, soonest first: one, in all but a few cases. */
export const clientWeddingList = z.object({ items: z.array(clientWeddingView) });
export type ClientWeddingList = z.infer<typeof clientWeddingList>;

/** The weddings list's filters. `month` ("2027-02") keeps weddings with a day in that month. */
export const weddingProjectListQuery = cursorQuery.extend({
  /** Soonest first; `finished` begins with the latest. */
  view: weddingProjectView.optional(),
  status: weddingProjectStatus.optional(),
  leadUserId: uuid.optional(),
  destinationId: uuid.optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a month such as 2027-02")
    .optional(),
  /** Matches the code, the wedding's name, the account's or the destination's. */
  search: storableText().min(1).max(100).optional(),
});
export type WeddingProjectListQuery = z.infer<typeof weddingProjectListQuery>;

export const weddingProjectPage = page(weddingProjectSummary);
export type WeddingProjectPage = z.infer<typeof weddingProjectPage>;

/** How many weddings each view holds for the reader; `mine` are those to come that they run. */
export const weddingProjectCounts = z.object({
  comingUp: z.number().int().nonnegative(),
  mine: z.number().int().nonnegative(),
  closing: z.number().int().nonnegative(),
  finished: z.number().int().nonnegative(),
});
export type WeddingProjectCounts = z.infer<typeof weddingProjectCounts>;

/*
 * What the create screen needs before a wedding exists. Whoever may create a wedding may read these,
 * and only these: a Project Manager otherwise reads the accounts of their own weddings alone.
 */

/** Look an account up by name; two letters at least, so no one lists every client by asking for none. */
export const weddingAccountSearchQuery = z.object({
  search: storableText().min(2).max(100),
});
export type WeddingAccountSearchQuery = z.infer<typeof weddingAccountSearchQuery>;

/** The accounts a search found, by name: twenty at most. */
export const weddingAccountOptionList = z.object({ items: z.array(named) });
export type WeddingAccountOptionList = z.infer<typeof weddingAccountOptionList>;

/** The staff who may lead a wedding, by name. */
export const weddingLeadOptionList = z.object({ items: z.array(named) });
export type WeddingLeadOptionList = z.infer<typeof weddingLeadOptionList>;

/** One account's rough wedding dates, and its records that belong to no wedding yet. */
export const weddingAccountSetup = z.object({
  account: named,
  tentativeDateFrom: isoDate.nullable(),
  tentativeDateTo: isoDate.nullable(),
  savedHotels: z.array(z.object({ id: uuid, hotel: named, destinationName: z.string() })),
  enquiries: z.array(
    z.object({
      id: uuid,
      hotel: named,
      status: hotelEnquiryStatus,
      dateFrom: isoDate,
      dateTo: isoDate,
    }),
  ),
  serviceAgreements: z.array(
    z.object({ id: uuid, serviceName: z.string(), status: serviceAgreementStatus }),
  ),
});
export type WeddingAccountSetup = z.infer<typeof weddingAccountSetup>;
