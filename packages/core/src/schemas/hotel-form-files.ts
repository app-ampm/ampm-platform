import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { contentKind, type ContentKind } from "./content-kinds";
import { DOCUMENT_TYPE_RULES, type DocumentKindCaps, type DocumentType } from "./document-types";
import { hotelFormRowId } from "./hotel-form-fields";
import { UPLOAD_REFUSAL_REASONS } from "./upload-refusals";

/*
 * The hotel form's files (D-197; plan §4.5 "Slots and types" and "Budgets", §7.1): where on the form a
 * file is sent (its slot), what each slot takes and how many it holds, what a page registers before it
 * sends a file's bytes, and how the draft answers a file. A file's kind is decided by its bytes on the
 * API (D-187 §2), never by its name or the type the browser declared; the caps here let a page refuse a
 * file early, and the API checks them again.
 */

const MIB = 1024 * 1024;

/**
 * Where on the form a file was sent: the three upload fields (the fact sheet, the food menu, the liquor
 * and beverage menu), the floor plans, and the photos of the property, of one room or venue row, and of
 * dining.
 *
 * @example
 * hotelFormFileSlot.parse("photo_room"); // "photo_room"
 */
export const HOTEL_FORM_FILE_SLOTS = [
  "fact_sheet",
  "food_menu",
  "beverage_menu",
  "floor_plan",
  "photo_property",
  "photo_room",
  "photo_venue",
  "photo_dining",
] as const;
export const hotelFormFileSlot = z.enum(HOTEL_FORM_FILE_SLOTS);
export type HotelFormFileSlot = z.infer<typeof hotelFormFileSlot>;

/** What a slot keeps a file as: a document of a type (D-187 §3), or a photo. */
export type HotelFormFileKeptAs =
  { readonly kind: "document"; readonly documentType: DocumentType } | { readonly kind: "photo" };

/** One slot's rules: what it keeps files as, the kinds it takes with each one's cap, and how many it holds. */
export interface HotelFormFileSlotRule {
  readonly keptAs: HotelFormFileKeptAs;
  readonly caps: DocumentKindCaps;
  /** The live files the slot holds: per room or venue row for a row's photos, else per request. */
  readonly maxLive: number;
  /** Whether a file of this slot names a room or venue row (its `rowId`). */
  readonly perRow: boolean;
}

/** Photos: JPEG, PNG or WebP, each up to 20 MiB before the browser downscales it (plan §4.5). */
const PHOTO_CAPS: DocumentKindCaps = { jpeg: 20 * MIB, png: 20 * MIB, webp: 20 * MIB };

const document = (documentType: DocumentType): HotelFormFileKeptAs => ({
  kind: "document",
  documentType,
});
const PHOTO: HotelFormFileKeptAs = { kind: "photo" };

/**
 * Every slot's rules (plan §4.5): the fact sheet (2 live, for example a fact sheet and a capacity chart),
 * the food and the beverage menu (3 each), floor plans (10), 20 property photos, 6 dining photos and 6
 * photos per room or venue row. The document slots take what their document type takes
 * (DOCUMENT_TYPE_RULES).
 *
 * @example
 * HOTEL_FORM_FILE_SLOT_RULES.food_menu.caps.xlsx; // 10485760 (10 MiB)
 */
export const HOTEL_FORM_FILE_SLOT_RULES: Readonly<
  Record<HotelFormFileSlot, HotelFormFileSlotRule>
> = {
  fact_sheet: rule(document("fact_sheet"), DOCUMENT_TYPE_RULES.fact_sheet, 2),
  food_menu: rule(document("menu"), DOCUMENT_TYPE_RULES.menu, 3),
  beverage_menu: rule(document("beverage_menu"), DOCUMENT_TYPE_RULES.beverage_menu, 3),
  floor_plan: rule(document("floor_plan"), DOCUMENT_TYPE_RULES.floor_plan, 10),
  photo_property: rule(PHOTO, PHOTO_CAPS, 20),
  photo_room: rule(PHOTO, PHOTO_CAPS, 6, true),
  photo_venue: rule(PHOTO, PHOTO_CAPS, 6, true),
  photo_dining: rule(PHOTO, PHOTO_CAPS, 6),
};

function rule(
  keptAs: HotelFormFileKeptAs,
  caps: DocumentKindCaps,
  maxLive: number,
  perRow = false,
): HotelFormFileSlotRule {
  return { keptAs, caps, maxLive, perRow };
}

/**
 * The kinds a slot takes.
 *
 * @example
 * hotelFormSlotKinds("floor_plan"); // ["pdf", "jpeg", "png"]
 */
export function hotelFormSlotKinds(slot: HotelFormFileSlot): ContentKind[] {
  return contentKind.options.filter((kind) => HOTEL_FORM_FILE_SLOT_RULES[slot].caps[kind]);
}

/**
 * The largest file a slot takes, of any kind: what a register is checked against, before the kind is known.
 *
 * @example
 * hotelFormSlotMaxBytes("fact_sheet"); // 26214400 (25 MiB, a PowerPoint)
 */
export function hotelFormSlotMaxBytes(slot: HotelFormFileSlot): number {
  return Math.max(...Object.values(HOTEL_FORM_FILE_SLOT_RULES[slot].caps));
}

/** Whether a slot keeps its files as photos (the photo budget) rather than documents. */
export function isHotelFormPhotoSlot(slot: HotelFormFileSlot): boolean {
  return HOTEL_FORM_FILE_SLOT_RULES[slot].keptAs.kind === "photo";
}

/** A file's name as the browser gave it: printable, trimmed, at most 255 characters. */
const fileName = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(
    (name) => [...name].every((char) => char.charCodeAt(0) >= 0x20 && char.charCodeAt(0) !== 0x7f),
    "A file name cannot hold control characters",
  );

/**
 * `POST /hotel-form/files`: a file the page is about to send. `id` is a UUID the page makes, so sending
 * the same register again (a retry) answers the same file. `rowId` names a room or venue row, for that
 * row's photos only. `type` is what the browser declared, kept and never trusted. `replacesFileId` names a
 * stored file of the same slot (and row) that this one retires once it is stored.
 */
export const hotelFormFileRegisterRequest = z
  .object({
    id: uuid.transform((id) => id.toLowerCase()),
    slot: hotelFormFileSlot,
    rowId: hotelFormRowId.nullable(),
    name: fileName,
    sizeBytes: z.number().int().positive(),
    type: z.string().trim().max(127).nullable(),
    replacesFileId: uuid.transform((id) => id.toLowerCase()).nullable(),
  })
  .strict()
  .refine((file) => HOTEL_FORM_FILE_SLOT_RULES[file.slot].perRow === (file.rowId !== null), {
    message: "Name a room or venue row for a room's or a venue's photos, and only for those",
    path: ["rowId"],
  });
export type HotelFormFileRegisterRequest = z.input<typeof hotelFormFileRegisterRequest>;
export type HotelFormFileRegistration = z.infer<typeof hotelFormFileRegisterRequest>;

/** `PATCH /hotel-form/files/:fileId`: a new caption (null clears it), or a photo moved to another row. */
export const hotelFormFileUpdateRequest = z
  .object({
    caption: z.string().trim().max(255).nullable().optional(),
    rowId: hotelFormRowId.optional(),
  })
  .strict()
  .refine((change) => change.caption !== undefined || change.rowId !== undefined, {
    message: "Change the caption or the row",
  });
export type HotelFormFileUpdateRequest = z.input<typeof hotelFormFileUpdateRequest>;

/** `…/files/:fileId`'s params. */
export const hotelFormFileParams = z
  .object({ fileId: uuid.transform((id) => id.toLowerCase()) })
  .strict();
export type HotelFormFileParams = z.infer<typeof hotelFormFileParams>;

/**
 * Why a file was not kept: a content check's reason (UPLOAD_REFUSAL_REASONS), `infected` (the antivirus
 * scan) or `over_cap` (larger than its kind's cap for the slot).
 */
export const HOTEL_FORM_FILE_REJECTIONS = [
  ...UPLOAD_REFUSAL_REASONS,
  "infected",
  "over_cap",
] as const;
export const hotelFormFileRejection = z.enum(HOTEL_FORM_FILE_REJECTIONS);
export type HotelFormFileRejection = z.infer<typeof hotelFormFileRejection>;

/** A file as the draft answers it: waiting for its bytes, kept, or refused (removed and expired are not). */
export const hotelFormFileStatus = z.enum(["registered", "stored", "rejected"]);
export type HotelFormFileStatus = z.infer<typeof hotelFormFileStatus>;

/**
 * One file in the draft: its slot and row, its name as sent and its caption, where it stands, why it was
 * refused, its size (as declared until it is kept, then as kept), the kind its bytes were found to be, who
 * sent it (null for a person who withdrew their privacy notice consent) and whether that was the person
 * signed in, when it was sent and kept, the file a replacement retires, and a signed 15-minute thumbnail
 * for a kept photo, relative to the API (`ApiClient.mediaUrl` makes it absolute).
 */
export const hotelFormFileView = z
  .object({
    id: uuid,
    slot: hotelFormFileSlot,
    rowId: uuid.nullable(),
    name: z.string(),
    caption: z.string().nullable(),
    status: hotelFormFileStatus,
    rejection: hotelFormFileRejection.nullable(),
    sizeBytes: z.number().int().positive(),
    kind: contentKind.nullable(),
    uploadedBy: z.string().nullable(),
    isYours: z.boolean(),
    registeredAt: isoDateTime,
    storedAt: isoDateTime.nullable(),
    replacesFileId: uuid.nullable(),
    thumbnailUrl: z.string().nullable(),
  })
  .strict();
export type HotelFormFileView = z.infer<typeof hotelFormFileView>;

/** One budget as the draft answers it: what is used and the most allowed. */
const usage = z
  .object({ used: z.number().int().min(0), max: z.number().int().positive() })
  .strict();

/**
 * The request's file budgets (plan §4.5 "Budgets"): live photos and documents, bytes retained (removed and
 * replaced files count), today's removals, and the bytes the person signed in has sent.
 */
export const hotelFormFileBudgets = z
  .object({
    photos: usage,
    documents: usage,
    bytes: usage,
    removalsToday: usage,
    yourBytes: usage,
  })
  .strict();
export type HotelFormFileBudgets = z.infer<typeof hotelFormFileBudgets>;

/** `DELETE /hotel-form/files/:fileId`'s answer: the file is gone from the form (its bytes are kept). */
export const hotelFormFileRemoved = z.object({ id: uuid, removed: z.literal(true) }).strict();
export type HotelFormFileRemoved = z.infer<typeof hotelFormFileRemoved>;
