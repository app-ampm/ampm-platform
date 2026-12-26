import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { dayChange, dayFunction } from "./wedding-day";

/*
 * What was found at a wedding (module K, TW-45, D-425): where and when, where it is kept, and who took it back. A
 * wedding is closed once nothing is waiting any more (AC-15.2).
 */

export const MAX_LOST_ITEMS = 500;
export const MAX_LOST_ITEM_PHOTOS = 3;
export const LOST_ITEM_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const LOST_ITEM_WHAT_MAX = 200;
export const LOST_ITEM_PLACE_MAX = 120;
export const LOST_ITEM_OUTCOME_MAX = 300;

/** It waits; it is somebody's we know; it was given back; it went elsewhere. */
export const lostItemStatus = z.enum(["logged", "claimed", "returned", "disposed"]);
export type LostItemStatus = z.infer<typeof lostItemStatus>;

const NAME_MAX = 120;

/** Whose it is, or who took it: a guest of the wedding, else a name. */
export const lostItemOwner = z
  .object({ guestId: uuid.nullable(), name: z.string(), household: z.string().nullable() })
  .strict();
export type LostItemOwner = z.infer<typeof lostItemOwner>;

export const lostItemPhoto = z
  .object({ id: uuid, thumbnailUrl: z.string(), webUrl: z.string() })
  .strict();
export type LostItemPhoto = z.infer<typeof lostItemPhoto>;

export const lostItem = z
  .object({
    id: uuid,
    what: z.string(),
    /** Where it was found. */
    place: z.string(),
    /** The function it was found at; null for one at none. */
    functionId: uuid.nullable(),
    foundOn: z.iso.date(),
    /** Who has it now, or where it is: "Hospitality desk, box 2". */
    keptAt: z.string().nullable(),
    status: lostItemStatus,
    owner: lostItemOwner.nullable(),
    /** What became of something that went elsewhere. */
    outcome: z.string().nullable(),
    /** When it was given back or went elsewhere. */
    settledAt: isoDateTime.nullable(),
    /** Who wrote it down. */
    by: z.string().nullable(),
    photos: z.array(lostItemPhoto),
    version: z.number().int().positive(),
  })
  .strict();
export type LostItem = z.infer<typeof lostItem>;

export const weddingLostProperty = z
  .object({
    functions: z.array(dayFunction),
    /** What waits first, the newest first; then what is settled. */
    items: z.array(lostItem),
  })
  .strict();
export type WeddingLostProperty = z.infer<typeof weddingLostProperty>;

const fields = z
  .object({
    what: storableText().min(1, "Say what it is").max(LOST_ITEM_WHAT_MAX),
    place: storableText().min(1, "Say where it was found").max(LOST_ITEM_PLACE_MAX),
    functionId: uuid.nullable(),
    foundOn: z.iso.date(),
    keptAt: optionalText(LOST_ITEM_PLACE_MAX),
  })
  .strict();

export const lostItemAddRequest = fields;
export type LostItemAddRequest = z.infer<typeof lostItemAddRequest>;

export const lostItemUpdateRequest = fields
  .partial()
  .extend({ version: dayChange.version })
  .strict();
export type LostItemUpdateRequest = z.infer<typeof lostItemUpdateRequest>;

/** A guest by who they are on the list, anybody else by name. */
export const lostItemOwnerSent = z.union([
  z.object({ guestId: uuid }).strict(),
  z.object({ name: storableText().min(1, "Give a name").max(NAME_MAX) }).strict(),
]);
export type LostItemOwnerSent = z.infer<typeof lostItemOwnerSent>;

export const lostItemMoveRequest = z
  .object({
    version: dayChange.version,
    status: lostItemStatus,
    /** Whose it is, or who took it; left out, whoever was known stays. */
    owner: lostItemOwnerSent.optional(),
    outcome: storableText().min(1, "Say what became of it").max(LOST_ITEM_OUTCOME_MAX).optional(),
  })
  .strict()
  .refine(({ status, outcome }) => status !== "disposed" || outcome !== undefined, {
    path: ["outcome"],
    message: "Say what became of it",
  });
export type LostItemMoveRequest = z.infer<typeof lostItemMoveRequest>;

/** Whether it is still to be settled, and so keeps a wedding from closing. */
export const isLostItemOpen = ({ status }: Pick<LostItem, "status">): boolean =>
  status === "logged" || status === "claimed";
