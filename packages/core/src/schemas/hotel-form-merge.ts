import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { hotelReviewPhotoPermission } from "./hotel-form.js";
import { hotelFormFileSlot } from "./hotel-form-files.js";
import { HOTEL_FORM_SECTION_KEYS } from "./hotel-form-section-keys.js";
import { hotelVenueType } from "./hotels.js";
import { catalogueSlug, hotelStatus } from "./hotels-admin.js";
import { hotelVerificationFieldGroup } from "./hotel-rates.js";
import { hotelVenueSetting } from "./hotel-rooms-venues.js";
import { mediaPurpose } from "./media.js";

/*
 * The merge of a hotel information request (D-198; plan §4.6, §6.1, §7.2): the reviewer's stored
 * decisions (the review draft), what merge-preview answers (each value AMPM has beside what the hotel
 * says, the warnings and what still blocks Apply, and the plan hash), the merge's request and its stored
 * summary, and the out-of-band confirmation of a contact channel. Slice 10a covers the hotel's own
 * fields, its contacts and its documents; Slice 11a adds its rooms, venues and photos (D-200).
 */

const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/, "a SHA-256 in hex");

/** What a reviewer decides for one item: Keep AMPM's, Use the hotel's, Edit, add a contact, a file's fate. */
export const hotelMergeDecision = z.enum(["take", "edit", "keep", "create", "adopt", "decline"]);
export type HotelMergeDecision = z.infer<typeof hotelMergeDecision>;

/** The kinds of item a merge decides: a field, a contact, a document, a room, a venue, a photo. */
export const hotelMergeItemKind = z.enum(["field", "contact", "file", "room", "venue", "photo"]);
export type HotelMergeItemKind = z.infer<typeof hotelMergeItemKind>;

/** The field groups a merge may record a `hotel_form` verification for (never rates or availability). */
export const HOTEL_MERGE_VERIFY_GROUPS = [
  "profile",
  "rooms",
  "venues",
  "contacts",
  "policies",
] as const;
export const hotelMergeVerifyGroup = hotelVerificationFieldGroup.extract(HOTEL_MERGE_VERIFY_GROUPS);
export type HotelMergeVerifyGroup = z.infer<typeof hotelMergeVerifyGroup>;

/**
 * An item's key: `field:<column>`, `contact:<n>`, `file:<id>` for a document, `photo:<id>`, and
 * `room:<row id>` or `venue:<row id>` for a row the hotel gave (its form row id, so a decision outlives a
 * resubmission that keeps the row).
 */
export const hotelMergeItemKey = z
  .string()
  .max(64)
  .regex(
    /^(field:[a-zA-Z]+|contact:\d{1,2}|(file|photo|room|venue):[0-9a-f-]{36})$/,
    "Not an item of this merge",
  );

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
    /** A room or venue: the hotel's live row "Use the hotel's" updates, when the match is not exact. */
    rowId: uuid.nullish(),
    /** A venue: its type and setting, over the hotel's answer (a new venue needs both). */
    venueType: hotelVenueType.nullish(),
    setting: hotelVenueSetting.nullish(),
    /** A photo: what it shows, the hotel's live room or venue it shows, and whether clients see it. */
    purpose: mediaPurpose.nullish(),
    subjectId: uuid.nullish(),
    showToClients: z.boolean().nullish(),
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
    /**
     * AMPM's own side of each item as the reviewer last saw it, by the hash the preview gave: when it has
     * changed since, a decision that would write over it no longer holds (D-271). The API fills in an
     * item the caller leaves out, as it answers.
     */
    ours: z.record(hotelMergeItemKey, sha256Hex).nullish(),
  })
  .strict()
  .refine((draft) => new Set(draft.verify).size === draft.verify.length, {
    message: "Tick each field group once",
    path: ["verify"],
  })
  .refine((draft) => Object.keys(draft.decisions).length <= 400, {
    message: "Too many decisions",
    path: ["decisions"],
  })
  .refine((draft) => Object.keys(draft.ours ?? {}).length <= 400, {
    message: "Too many items",
    path: ["ours"],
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
    /** AMPM's own side as a hash, sent back in the draft's `ours`; null for a file or photo. */
    currentHash: sha256Hex.nullable(),
    /** AMPM's own side changed since the reviewer saw it, so the item has to be decided again (D-271). */
    isMoved: z.boolean(),
    isSame: z.boolean(),
    isIdentity: z.boolean(),
    isEditOnly: z.boolean(),
    flags: z.array(hotelMergeFlag),
    options: z.array(hotelMergeDecision),
    suggested: hotelMergeDecision.nullable(),
    decision: hotelMergeDecisionEntry.nullable(),
    resolved: hotelMergeDecision.nullable(),
    /**
     * The hotel's live contacts or rows an incoming one matches, and by what: a contact by email, phone
     * or name; a room or venue by name, or by a similar name the reviewer may pick (D-200).
     */
    match: z
      .object({ by: z.enum(["email", "phone", "name", "similar"]), ids: z.array(uuid) })
      .strict()
      .nullable(),
    needsConfirmation: z.boolean(),
    isConfirmed: z.boolean(),
    slot: hotelFormFileSlot.nullable(),
    /** A venue: the type its name suggests, when the hotel gave none; never applied unasked. */
    suggestedVenueType: hotelVenueType.nullable(),
    /** A room or venue photo: the item of the row the hotel sent it on. */
    rowKey: hotelMergeItemKey.nullable(),
    /** A photo: whether its SHA-256 is in a submitted revision with a Yes to 7.5. */
    isShowable: z.boolean(),
  })
  .strict();
export type HotelMergeItem = z.infer<typeof hotelMergeItem>;

/** A warning or a blocker, naming the item it is about when there is one. */
export const hotelMergeNote = z
  .object({ code: z.string().max(64), message: z.string(), itemKey: hotelMergeItemKey.nullable() })
  .strict();
export type HotelMergeNote = z.infer<typeof hotelMergeNote>;

const seenRows = z.array(z.object({ id: uuid, updatedAt: isoDateTime }).strict()).max(500);

/**
 * What the review saw of the catalogue: the hotel's fields' hash, and each live row's `updated_at`. A
 * caller from before rooms and venues (D-200) saw none of them: an empty list, which any live row then
 * answers as changed.
 */
export const hotelMergeSeen = z
  .object({
    hotel: sha256Hex.nullable(),
    contacts: seenRows,
    rooms: seenRows.default([]),
    venues: seenRows.default([]),
  })
  .strict();
export type HotelMergeSeen = z.infer<typeof hotelMergeSeen>;

/** `POST …/:id/merge-preview`: the review as it stands, and the plan hash Apply must send back. */
export const hotelMergePreview = z
  .object({
    requestId: uuid,
    revision: z.number().int().min(1),
    reviewVersion: z.number().int().min(0),
    photoPermission: hotelReviewPhotoPermission,
    hotelId: uuid.nullable(),
    hotelStatus: hotelStatus.nullable(),
    items: z.array(hotelMergeItem),
    warnings: z.array(hotelMergeNote),
    blockers: z.array(hotelMergeNote),
    draft: hotelReviewDraft,
    seen: hotelMergeSeen,
    /** The hotel's live rooms and venues by name: what a row may update and a photo may show. */
    rows: z
      .object({
        rooms: z.array(z.object({ id: uuid, name: z.string() }).strict()),
        venues: z.array(z.object({ id: uuid, name: z.string() }).strict()),
      })
      .strict(),
    /** A signed 15-minute thumbnail of each photo that has one, by its item's key: not part of the plan. */
    thumbnails: z.record(z.string(), z.string()).default({}),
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
    /** Rooms, venues and photos (D-200); 0 in a summary stored before Slice 11a. */
    roomsCreated: z.number().int().min(0).default(0),
    roomsUpdated: z.number().int().min(0).default(0),
    venuesCreated: z.number().int().min(0).default(0),
    venuesUpdated: z.number().int().min(0).default(0),
    photosAdopted: z.number().int().min(0).default(0),
    photosShown: z.number().int().min(0).default(0),
    verified: z.array(hotelMergeVerifyGroup),
    photoPermission: hotelReviewPhotoPermission,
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

/** A room category or a venue of a hotel, as the Retire route names it (D-200). */
export const hotelRowKind = z.enum(["room", "venue"]);
export type HotelRowKind = z.infer<typeof hotelRowKind>;

/**
 * `POST /hotels-admin/hotels/:hotelId/rooms|venues/:id/retire`: the row retired. A row that live rate
 * items still price answers 409 with their count.
 */
export const hotelRowRetired = z.object({ id: uuid, kind: hotelRowKind }).strict();
export type HotelRowRetired = z.infer<typeof hotelRowRetired>;
