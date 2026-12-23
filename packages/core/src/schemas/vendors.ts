import { z } from "zod";

import { GSTIN_REFUSAL, normaliseGstin } from "../gstin";
import { INSTAGRAM_REFUSAL, normaliseInstagramHandle } from "../instagram";
import { readHttpsWebsite, WEBSITE_MAX_LENGTH } from "../web-address";
import { cursorQuery, isoDateTime, optionalText, page, storableText, uuid } from "./common";
import { vendorAvailabilityAnswer } from "./vendor-availability";

/*
 * AMPM's vendors as its team reads them (module H, TW-60 and TW-61, D-328). The profile goes to every reader of
 * "Vendor profiles, client fields". Contacts, rating and notes, and bank details are in `vendor-private.ts`, each
 * behind its own permission. What a wedding's family sees of a vendor is another, narrower model.
 */

/**
 * Where AMPM stands with a vendor. `prospective` is one it has not worked with yet, `preferred` one it goes to
 * first. An `inactive` or a `blacklisted` one can be put on no wedding.
 */
export const vendorStatus = z.enum([
  "prospective",
  "active",
  "preferred",
  "inactive",
  "blacklisted",
]);
export type VendorStatus = z.infer<typeof vendorStatus>;

/** A category as a vendor names it. */
export const vendorCategoryName = z.object({ id: uuid, name: z.string() }).strict();
export type VendorCategoryName = z.infer<typeof vendorCategoryName>;

const summaryFields = {
  id: uuid,
  name: z.string(),
  status: vendorStatus,
  primaryCategory: vendorCategoryName,
  /** What else they do, in the categories' own order. */
  otherCategories: z.array(vendorCategoryName),
  baseCity: z.string().nullable(),
  /** Where they travel to work, in their own words. */
  serviceArea: z.string().nullable(),
};

/** One vendor, as every reader of the profiles gets it. */
export const vendorProfile = z
  .object({
    ...summaryFields,
    /** What a family may be told of them. */
    descriptionClient: z.string().nullable(),
    website: z.string().nullable(),
    /** Without its @ sign. */
    instagramHandle: z.string().nullable(),
    gstin: z.string().nullable(),
    /** The first time they became active or preferred. */
    onboardedAt: isoDateTime.nullable(),
    updatedAt: isoDateTime,
  })
  .strict();
export type VendorProfile = z.infer<typeof vendorProfile>;

const ratingField = { internalRating: z.number().int().nullable() };
/** What the vendor said of the days the list was asked about; null when somebody has still to ask them. */
const availabilityField = { availability: vendorAvailabilityAnswer.nullable() };

const listedFields = {
  ...summaryFields,
  /** A 15-minute link to the first picture a family may see of their work; null while there is none. */
  coverUrl: z.string().nullable(),
};

/** A vendor in the list, as every reader of the profiles gets it. */
export const vendorListed = z.object(listedFields).strict();
/** The same for a reader of ratings. */
export const vendorListedRated = z.object({ ...listedFields, ...ratingField }).strict();
/** The same for a reader of availability, on a list asked about some days. */
export const vendorListedOverDays = z.object({ ...listedFields, ...availabilityField }).strict();
/** The same for a reader of both. */
export const vendorListedRatedOverDays = z
  .object({ ...listedFields, ...ratingField, ...availabilityField })
  .strict();

/**
 * One vendor of the list: the model of whoever reads it. A part they may not read is absent. Narrow it with `in`.
 *
 * @example
 * const rating = "internalRating" in vendor ? vendor.internalRating : undefined;
 */
export const vendorListItem = z.union([
  vendorListedRatedOverDays,
  vendorListedRated,
  vendorListedOverDays,
  vendorListed,
]);
export type VendorListItem = z.infer<typeof vendorListItem>;

export const vendorPage = page(vendorListItem);
export type VendorPage = z.infer<typeof vendorPage>;

/** The most days a list is asked about at once. */
export const VENDOR_DAYS_MAX = 31;
const DAY_MS = 24 * 60 * 60 * 1000;

const filterFields = {
  /** Matches the name or the city. */
  search: storableText().min(1).max(100).optional(),
  status: vendorStatus.optional(),
  /** The first and the last day somebody needs them, both or neither. Only for a reader of availability. */
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  /** Leaves out whoever is booked or away on any of those days. */
  leaveOut: z.literal("taken").optional(),
};

interface AskedDays {
  readonly from?: string | undefined;
  readonly to?: string | undefined;
  readonly leaveOut?: "taken" | undefined;
}

function checkDays({ from, to, leaveOut }: AskedDays, ctx: z.RefinementCtx): void {
  const refuse = (path: string, message: string) =>
    ctx.addIssue({ code: "custom", message, path: [path] });
  if (from === undefined && to === undefined) {
    if (leaveOut !== undefined) refuse("leaveOut", "Say which days");
    return;
  }
  if (from === undefined) return refuse("from", "Give the first day too");
  if (to === undefined) return refuse("to", "Give the last day too");
  if (to < from) return refuse("to", "The last day cannot come before the first");
  if (Date.parse(to) - Date.parse(from) >= VENDOR_DAYS_MAX * DAY_MS) {
    refuse("to", `Ask about ${VENDOR_DAYS_MAX} days at most`);
  }
}

/** The team's list of vendors, by name. */
export const vendorListQuery = cursorQuery
  .extend({
    ...filterFields,
    cursor: uuid.optional(),
    /** What they do first, or as well. */
    categoryId: uuid.optional(),
  })
  .superRefine(checkDays);
export type VendorListQuery = z.infer<typeof vendorListQuery>;

/** The same filters, for the count beside each category. */
export const vendorCountsQuery = z.object(filterFields).superRefine(checkDays);
export type VendorCountsQuery = z.infer<typeof vendorCountsQuery>;

/** How many vendors the filters leave, in all and in each category that has any. One in two counts in both. */
export const vendorCounts = z
  .object({
    total: z.number().int().nonnegative(),
    categories: z.array(
      z.object({ categoryId: uuid, count: z.number().int().positive() }).strict(),
    ),
  })
  .strict();
export type VendorCounts = z.infer<typeof vendorCounts>;

/** Text kept in one form, such as a GST number, or refused with the words that say what to type. */
const kept = (read: (text: string) => string | null, refusal: string) =>
  storableText()
    .max(2048)
    .nullable()
    .transform((text, ctx) => {
      if (text === null || text === "") return null;
      const value = read(text);
      if (value !== null) return value;
      ctx.addIssue({ code: "custom", message: refusal });
      return z.NEVER;
    });

export const VENDOR_WEBSITE_REFUSAL = `Enter a web address that starts with https://, ${WEBSITE_MAX_LENGTH} characters at most.`;

function websiteOf(text: string): string | null {
  const reading = readHttpsWebsite(text);
  return "website" in reading ? reading.website : null;
}

const OTHER_CATEGORIES_MAX = 20;

const vendorFields = {
  name: storableText().min(1).max(255),
  status: vendorStatus,
  primaryCategoryId: uuid,
  otherCategoryIds: z.array(uuid).max(OTHER_CATEGORIES_MAX),
  descriptionClient: optionalText(10_000),
  website: kept(websiteOf, VENDOR_WEBSITE_REFUSAL),
  instagramHandle: kept(normaliseInstagramHandle, INSTAGRAM_REFUSAL),
  baseCity: optionalText(255),
  serviceArea: optionalText(255),
  gstin: kept(normaliseGstin, GSTIN_REFUSAL),
};

/** Add a vendor. Only a name and what they do first must be given. */
export const vendorCreateRequest = z
  .object({
    ...vendorFields,
    status: vendorFields.status.default("prospective"),
    otherCategoryIds: vendorFields.otherCategoryIds.default([]),
    descriptionClient: vendorFields.descriptionClient.default(null),
    website: vendorFields.website.default(null),
    instagramHandle: vendorFields.instagramHandle.default(null),
    baseCity: vendorFields.baseCity.default(null),
    serviceArea: vendorFields.serviceArea.default(null),
    gstin: vendorFields.gstin.default(null),
  })
  .strict();
export type VendorCreateRequest = z.infer<typeof vendorCreateRequest>;
/** The same as a form sends it: all but the name and the first category may be left out. */
export type VendorCreateInput = z.input<typeof vendorCreateRequest>;

/** Change a vendor's profile. Only the fields sent change; `otherCategoryIds` is the whole of them. */
export const vendorUpdateRequest = z
  .object(vendorFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorUpdateRequest = z.infer<typeof vendorUpdateRequest>;

/** The answer to taking a vendor off the list. */
export const vendorRemovedResponse = z.object({ id: uuid }).strict();
export type VendorRemovedResponse = z.infer<typeof vendorRemovedResponse>;

/** The most vendors one change of status takes (AC-23.3). */
export const VENDOR_STATUS_CHANGE_MAX = 200;

/** Say of many vendors at once where AMPM stands with them. All of them change, or none does. */
export const vendorStatusChangeRequest = z
  .object({
    vendorIds: z.array(uuid).min(1).max(VENDOR_STATUS_CHANGE_MAX),
    status: vendorStatus,
  })
  .strict()
  .refine(({ vendorIds }) => new Set(vendorIds).size === vendorIds.length, {
    message: "Each vendor once",
    path: ["vendorIds"],
  });
export type VendorStatusChangeRequest = z.infer<typeof vendorStatusChangeRequest>;

/** How many changed: one that stood there already is not counted. */
export const vendorStatusChangeResponse = z
  .object({ changed: z.number().int().nonnegative() })
  .strict();
export type VendorStatusChangeResponse = z.infer<typeof vendorStatusChangeResponse>;
