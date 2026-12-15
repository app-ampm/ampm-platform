import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { hotelFormPhotoPermission } from "./hotel-form.js";
import { hotelFormFileSlot } from "./hotel-form-files.js";
import { HOTEL_FORM_SECTION_KEYS } from "./hotel-form-section-keys.js";
import { catalogueSlug, hotelStatus } from "./hotels-admin.js";
import { hotelVerificationFieldGroup } from "./hotel-rates.js";

/*
 * The merge of a hotel information request (D-198; plan §4.6, §6.1, §7.2): the reviewer's stored
 * decisions (the review draft), what merge-preview answers (each value AMPM has beside what the hotel
 * says, the warnings and what still blocks Apply, and the plan hash), the merge's request and its stored
 * summary, and the out-of-band confirmation of a contact channel. Slice 10a covers the hotel's own
 * fields, its contacts and its documents; rooms, venues and photos join in Slice 11.
 */

const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/, "a SHA-256 in hex");

/** What a reviewer decides for one item: Keep AMPM's, Use the hotel's, Edit, add a contact, a file's fate. */
export const hotelMergeDecision = z.enum(["take", "edit", "keep", "create", "adopt", "decline"]);
export type HotelMergeDecision = z.infer<typeof hotelMergeDecision>;

/** The kinds of item a merge decides in Slice 10a. */
export const hotelMergeItemKind = z.enum(["field", "contact", "file"]);
export type HotelMergeItemKind = z.infer<typeof hotelMergeItemKind>;

/** The field groups a merge may record a `hotel_form` verification for in Slice 10a (never rates). */
export const HOTEL_MERGE_VERIFY_GROUPS = ["profile", "contacts", "policies"] as const;
export const hotelMergeVerifyGroup = hotelVerificationFieldGroup.extract(HOTEL_MERGE_VERIFY_GROUPS);
export type HotelMergeVerifyGroup = z.infer<typeof hotelMergeVerifyGroup>;

/** An item's key: `field:<column>`, `contact:<n>` or `file:<id>`. */
export const hotelMergeItemKey = z
  .string()
  .max(64)
  .regex(/^(field:[a-zA-Z]+|contact:\d{1,2}|file:[0-9a-f-]{36})$/, "Not an item of this merge");

/** A value the reviewer types for Edit: text, a number, a Yes or No, or a list of labels. */
export const hotelMergeEditValue = z.union([
  z.string().trim().min(1).max(10_000),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().trim().min(1).max(255)).max(60),
]);
export type HotelMergeEditValue = z.infer<typeof hotelMergeEditValue>;

/** One stored decision, bound to the hash of the hotel's value it was made on (plan §4.6 Resubmission). */
export const hotelMergeDecisionEntry = z
  .object({
    decision: hotelMergeDecision,
    valueHash: sha256Hex,
    value: hotelMergeEditValue.nullish(),
    contactId: uuid.nullish(),
    makePrimary: z.boolean().nullish(),
  })
  .strict();
export type HotelMergeDecisionEntry = z.infer<typeof hotelMergeDecisionEntry>;

/** For a new hotel: its destination (an existing one) and its web address, when not the name's. */
export const hotelMergeNewHotel = z
  .object({ destinationId: uuid.nullish(), slug: catalogueSlug.nullish() })
  .strict();
export type HotelMergeNewHotel = z.infer<typeof hotelMergeNewHotel>;

/** The reviewer's decisions as stored on the request (`review_draft_json`). */
export const hotelReviewDraft = z
  .object({
    decisions: z.record(hotelMergeItemKey, hotelMergeDecisionEntry),
    verify: z.array(hotelMergeVerifyGroup).max(HOTEL_MERGE_VERIFY_GROUPS.length),
    /** Why the client fields of an active hotel are written from a revision with a No to 7.5. */
    overrideReason: z.string().trim().min(10).max(2000).nullish(),
    newHotel: hotelMergeNewHotel.nullish(),
  })
  .strict()
  .refine((draft) => new Set(draft.verify).size === draft.verify.length, {
    message: "Tick each field group once",
    path: ["verify"],
  })
  .refine((draft) => Object.keys(draft.decisions).length <= 200, {
    message: "Too many decisions",
    path: ["decisions"],
  });
export type HotelReviewDraft = z.infer<typeof hotelReviewDraft>;

/** The empty draft a review starts from. */
export const EMPTY_HOTEL_REVIEW_DRAFT: HotelReviewDraft = { decisions: {}, verify: [] };

/** `PUT …/:id/review-draft`: the whole draft, written only over the version it was read at. */
export const hotelReviewDraftRequest = z
  .object({ baseVersion: z.number().int().min(0), draft: hotelReviewDraft })
  .strict();
export type HotelReviewDraftRequest = z.infer<typeof hotelReviewDraftRequest>;

/** A text value that would put contact details before clients (plan §4.6): kept out of bulk accept. */
export const hotelMergeFlag = z.enum(["phone", "email", "url"]);
export type HotelMergeFlag = z.infer<typeof hotelMergeFlag>;

/** One item of the review: what AMPM has, what the hotel says, and what is decided. */
export const hotelMergeItem = z
  .object({
    key: hotelMergeItemKey,
    kind: hotelMergeItemKind,
    section: z.enum(HOTEL_FORM_SECTION_KEYS),
    field: z.string().nullable(),
    audience: z.enum(["client", "internal"]),
    current: z.json(),
    incoming: z.json(),
    valueHash: sha256Hex,
    isSame: z.boolean(),
    isIdentity: z.boolean(),
    isEditOnly: z.boolean(),
    flags: z.array(hotelMergeFlag),
    options: z.array(hotelMergeDecision),
    suggested: hotelMergeDecision.nullable(),
    decision: hotelMergeDecisionEntry.nullable(),
    resolved: hotelMergeDecision.nullable(),
    /** The existing contacts an incoming one matches, and by what. */
    match: z
      .object({ by: z.enum(["email", "phone", "name"]), contactIds: z.array(uuid) })
      .strict()
      .nullable(),
    needsConfirmation: z.boolean(),
    isConfirmed: z.boolean(),
    slot: hotelFormFileSlot.nullable(),
  })
  .strict();
export type HotelMergeItem = z.infer<typeof hotelMergeItem>;

/** A warning or a blocker, naming the item it is about when there is one. */
export const hotelMergeNote = z
  .object({ code: z.string().max(64), message: z.string(), itemKey: hotelMergeItemKey.nullable() })
  .strict();
export type HotelMergeNote = z.infer<typeof hotelMergeNote>;

/** What the review saw of the catalogue: the hotel's fields' hash and each contact's `updated_at`. */
export const hotelMergeSeen = z
  .object({
    hotel: sha256Hex.nullable(),
    contacts: z.array(z.object({ id: uuid, updatedAt: isoDateTime }).strict()).max(500),
  })
  .strict();
export type HotelMergeSeen = z.infer<typeof hotelMergeSeen>;

/** `POST …/:id/merge-preview`: the review as it stands, and the plan hash Apply must send back. */
export const hotelMergePreview = z
  .object({
    requestId: uuid,
    revision: z.number().int().min(1),
    reviewVersion: z.number().int().min(0),
    photoPermission: hotelFormPhotoPermission,
    hotelId: uuid.nullable(),
    hotelStatus: hotelStatus.nullable(),
    items: z.array(hotelMergeItem),
    warnings: z.array(hotelMergeNote),
    blockers: z.array(hotelMergeNote),
    draft: hotelReviewDraft,
    seen: hotelMergeSeen,
    planHash: sha256Hex,
    canMerge: z.boolean(),
  })
  .strict();
export type HotelMergePreview = z.infer<typeof hotelMergePreview>;

/** `POST …/:id/merge`: the plan the reviewer saw, and what they saw of the catalogue. */
export const hotelMergeRequest = z.object({ planHash: sha256Hex, seen: hotelMergeSeen }).strict();
export type HotelMergeRequest = z.infer<typeof hotelMergeRequest>;

/** What a merge did, stored on the request and answered again to a repeat of the same plan. */
export const hotelMergeSummary = z
  .object({
    requestId: uuid,
    hotelId: uuid,
    isNewHotel: z.boolean(),
    revision: z.number().int().min(1),
    planHash: sha256Hex,
    mergedAt: isoDateTime,
    fields: z.array(z.string()),
    contactsCreated: z.number().int().min(0),
    contactsUpdated: z.number().int().min(0),
    documentsAdopted: z.number().int().min(0),
    documentsDeclined: z.number().int().min(0),
    verified: z.array(hotelMergeVerifyGroup),
    photoPermission: hotelFormPhotoPermission,
    hasOverride: z.boolean(),
  })
  .strict();
export type HotelMergeSummary = z.infer<typeof hotelMergeSummary>;

/** How a reviewer confirmed a contact-channel change out of band (plan §4.6). */
export const hotelChannelConfirmMethod = z.enum(["called_contact", "called_switchboard"]);
export type HotelChannelConfirmMethod = z.infer<typeof hotelChannelConfirmMethod>;

/** `POST …/:id/contacts/:rowRef/confirm-channel`: binds to the value the reviewer confirmed. */
export const hotelChannelConfirmRequest = z
  .object({
    valueHash: sha256Hex,
    method: hotelChannelConfirmMethod,
    note: z.string().trim().max(2000).nullish(),
  })
  .strict();
export type HotelChannelConfirmRequest = z.infer<typeof hotelChannelConfirmRequest>;
