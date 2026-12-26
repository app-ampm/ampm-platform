import { z } from "zod";

import { storableText, uuid } from "./common";

/*
 * What AMPM holds of one guest, when they ask (AC-27.2, D-394): find them on any wedding, hand them all of it as a file,
 * or take it off for good. Only a Super Admin does any of it (permission-matrix §5.15), and the last two are in the
 * history.
 */

/** The fewest letters or digits that look for somebody. */
export const GUEST_DATA_SEARCH_MIN = 2;
/** The most who are shown for one search; more words find fewer. */
export const GUEST_DATA_FOUND_MAX = 20;

export const guestDataQuery = z
  .object({
    search: storableText()
      .min(GUEST_DATA_SEARCH_MIN, "Type at least two letters of a name")
      .max(120),
  })
  .strict();
export type GuestDataQuery = z.infer<typeof guestDataQuery>;

/** What becomes of a household when one of it is erased. */
export const erasedHousehold = z.enum([
  /** It stands as it did, on the list or off it, with the others. */
  "stays",
  /** Nobody of it is on the list any more, so it is taken off, and AMPM still holds others who were in it. */
  "taken_off",
  /** Nobody else of it is held, so it is erased too. */
  "erased",
]);
export type ErasedHousehold = z.infer<typeof erasedHousehold>;

const named = z.object({ id: uuid, name: z.string() }).strict();

/** Somebody AMPM still holds, on a guest list or taken off one. */
export const foundGuest = z
  .object({
    ...{ id: uuid, name: z.string(), wedding: named, household: named },
    /** Whichever number or address tells them from another of the same name. */
    reach: z.string().nullable(),
    isOnList: z.boolean(),
    /** Who of the household AMPM writes to once they are gone, when it was them until now. */
    nextContact: z.string().nullable(),
    /** What erasing them does to their household. */
    householdAfter: erasedHousehold,
  })
  .strict();
export type FoundGuest = z.infer<typeof foundGuest>;

export const foundGuests = z.object({ items: z.array(foundGuest), isMore: z.boolean() }).strict();
export type FoundGuests = z.infer<typeof foundGuests>;

/** Everything held of one guest as a PDF in base64. */
export const guestDataFile = z.object({ fileName: z.string(), pdf: z.string() }).strict();
export type GuestDataFile = z.infer<typeof guestDataFile>;

/** Who asked for somebody to be erased. It is a choice and not words, so that no name gets into the history. */
export const erasureAskedBy = z.enum(["guest", "family"]);
export type ErasureAskedBy = z.infer<typeof erasureAskedBy>;

export const eraseGuestRequest = z
  .object({ askedBy: z.enum(erasureAskedBy.options, "Say who asked for it") })
  .strict();
export type EraseGuestRequest = z.infer<typeof eraseGuestRequest>;

/** What went. */
export const erasedGuest = z.object({ guestId: uuid, household: erasedHousehold }).strict();
export type ErasedGuest = z.infer<typeof erasedGuest>;
