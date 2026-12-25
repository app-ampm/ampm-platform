import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";

/*
 * The list a hotel gets of who sleeps in its rooms (module K, TW-55, AC-30.4): names, nights and the kind of room, and
 * nothing else. AMPM takes it as a file, sends it itself, and writes down who has it. A list stays as it was taken, so
 * the team sees what has changed in the rooms since the hotel got one.
 */

const count = z.number().int();
const person = z.object({ id: uuid, name: z.string() }).strict();
const size = { rooms: count, guests: count };

/** A list as somebody took it. */
export const takenRoomingList = z
  .object({ id: uuid, ...size, takenAt: isoDateTime, takenBy: person })
  .strict();
export type TakenRoomingList = z.infer<typeof takenRoomingList>;

/** One that the hotel has. */
export const givenRoomingList = takenRoomingList
  .extend({
    /** Who was given it, in the team's words: "The Leela, reservations". */
    givenTo: z.string(),
    givenAt: isoDateTime,
    givenBy: person,
  })
  .strict();
export type GivenRoomingList = z.infer<typeof givenRoomingList>;

/** Rooms that are on one list and not on the other, or not the same on both. */
export const roomingListChanges = z.object({ added: count, changed: count, gone: count }).strict();
export type RoomingListChanges = z.infer<typeof roomingListChanges>;

export const hotelRoomingList = z
  .object({
    hotel: person,
    /** What a list taken now has on it: the rooms the hospitality team confirmed, with everybody who may still come. */
    now: z
      .object({
        ...size,
        /** Of these rooms, those that were booked apart from the ones the hotel holds. */
        apart: count,
      })
      .strict(),
    leftOut: z
      .object({
        /** Rooms with people in them that nobody has confirmed. */
        unconfirmed: count,
        /** Confirmed rooms that are kept for somebody, so they have no name for the hotel. */
        kept: count,
        /** People in a confirmed room who no longer come. */
        leavers: count,
      })
      .strict(),
    /** The last list, while nobody has written down that the hotel has it. */
    taken: takenRoomingList
      .extend({
        /** The rooms are still as they are on it. */
        isCurrent: z.boolean(),
      })
      .strict()
      .nullable(),
    /** The last first. */
    given: z.array(givenRoomingList),
    /** What has changed since the hotel got its last one; null while it has none. */
    since: roomingListChanges.nullable(),
  })
  .strict();
export type HotelRoomingList = z.infer<typeof hotelRoomingList>;

/** The wedding's hotels that have rooms on the board, or had a list; the main one first. */
export const weddingRoomingLists = z.object({ hotels: z.array(hotelRoomingList) }).strict();
export type WeddingRoomingLists = z.infer<typeof weddingRoomingLists>;

export const takeRoomingListRequest = z.object({ hotelId: uuid }).strict();
export type TakeRoomingListRequest = z.infer<typeof takeRoomingListRequest>;

/** A list as an Excel file in base64, a row for each room. */
export const roomingListFile = z
  .object({ listId: uuid, fileName: z.string(), workbook: z.string(), rowCount: count })
  .strict();
export type RoomingListFile = z.infer<typeof roomingListFile>;

export const giveRoomingListRequest = z
  .object({ givenTo: storableText().min(1, "Say who has it").max(120) })
  .strict();
export type GiveRoomingListRequest = z.infer<typeof giveRoomingListRequest>;
