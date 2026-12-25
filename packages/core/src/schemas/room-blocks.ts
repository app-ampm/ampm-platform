import { z } from "zod";

import { nightsOf } from "../room-nights";
import { money, optionalText, uuid } from "./common";

/*
 * The rooms a hotel holds for a wedding: so many of one kind for some nights, and the day by which AMPM gives back what
 * it will not fill (module K, TW-55, Q19, D-382). What AMPM pays the hotel for one is read and written on its own.
 */

/** How far the hotel has gone: AMPM asked, the hotel holds them, a contract is signed for them. */
export const roomBlockStatus = z.enum(["requested", "held", "contracted"]);
export type RoomBlockStatus = z.infer<typeof roomBlockStatus>;

export const MAX_ROOM_BLOCKS = 100;
export const ROOMS_MOST = 2000;
export const ROOM_NIGHTS_MOST = 60;
const NOTES_MAX = 2000;
/** The most a room costs a night, in paise: far more than any does, and what the column holds. */
export const ROOM_RATE_MOST = 1_000_000_000;

/** When rooms go back, and how near that is by the team's own setting (`rooms.release`). */
export const roomRelease = z
  .object({ by: z.iso.date(), standing: z.enum(["later", "soon", "past"]) })
  .strict();
export type RoomRelease = z.infer<typeof roomRelease>;

export const roomBlock = z
  .object({
    id: uuid,
    hotelId: uuid,
    category: z
      .object({ id: uuid, name: z.string(), sleeps: z.number().int().nullable() })
      .strict(),
    checkIn: z.iso.date(),
    /** The morning they leave, so no night of its own. */
    checkOut: z.iso.date(),
    rooms: z.number().int(),
    roomsGivenBack: z.number().int(),
    status: roomBlockStatus,
    /** Null when no day was agreed, and once every room is back. */
    release: roomRelease.nullable(),
    /** What the family pays for a room a night. */
    familyRate: money.nullable(),
    notes: z.string().nullable(),
  })
  .strict();
export type RoomBlock = z.infer<typeof roomBlock>;

/** A kind of room a hotel has, as AMPM's catalogue says. */
export const roomKind = z
  .object({
    id: uuid,
    name: z.string(),
    sleeps: z.number().int().nullable(),
    /** How many the hotel has in all. */
    rooms: z.number().int().nullable(),
  })
  .strict();
export type RoomKind = z.infer<typeof roomKind>;

export const weddingRoomBlocks = z
  .object({
    /** The wedding's hotels, the main one first, with the kinds of room each has. */
    hotels: z.array(z.object({ id: uuid, name: z.string(), kinds: z.array(roomKind) }).strict()),
    /** By the first night. */
    blocks: z.array(roomBlock),
  })
  .strict();
export type WeddingRoomBlocks = z.infer<typeof weddingRoomBlocks>;

const rate = money
  .extend({ minor: z.number().int().min(0).max(ROOM_RATE_MOST) })
  .strict()
  .nullable();

const fields = z
  .object({
    categoryId: uuid,
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    rooms: z.number().int().min(1).max(ROOMS_MOST),
    status: roomBlockStatus,
    releaseBy: z.iso.date().nullable(),
    familyRate: rate,
    notes: optionalText(NOTES_MAX),
  })
  .strict();

type Checked = Pick<z.infer<typeof fields>, "checkIn" | "checkOut" | "releaseBy" | "rooms"> & {
  readonly roomsGivenBack: number;
};

/**
 * What is wrong with rooms as they would then be: on the server for what is written, in the app for what is typed.
 *
 * @example
 * roomBlockFaults(block); // [{ path: "checkOut", message: "Choose a day after the first night" }]
 */
export function roomBlockFaults(
  block: Checked,
): { readonly path: "checkOut" | "releaseBy" | "roomsGivenBack"; readonly message: string }[] {
  const nights = nightsOf(block);
  const isLate = block.releaseBy !== null && block.releaseBy > block.checkIn;
  return [
    ...(nights === 0
      ? [{ path: "checkOut" as const, message: "Choose a day after the first night" }]
      : []),
    ...(nights > ROOM_NIGHTS_MOST
      ? [{ path: "checkOut" as const, message: `Choose ${ROOM_NIGHTS_MOST} nights at most` }]
      : []),
    ...(isLate
      ? [{ path: "releaseBy" as const, message: "Choose a day before the first night" }]
      : []),
    ...(block.roomsGivenBack > block.rooms
      ? [{ path: "roomsGivenBack" as const, message: "More than are held" }]
      : []),
  ];
}

export const roomBlockCreateRequest = fields;
export type RoomBlockCreateRequest = z.infer<typeof roomBlockCreateRequest>;
export type RoomBlockCreateInput = z.input<typeof roomBlockCreateRequest>;

/** Only what changes; giving rooms back is `roomsGivenBack`, how many in all. */
export const roomBlockUpdateRequest = fields
  .extend({ roomsGivenBack: z.number().int().min(0).max(ROOMS_MOST) })
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type RoomBlockUpdateRequest = z.infer<typeof roomBlockUpdateRequest>;

/** What AMPM pays the hotel for a room a night, for those who read AMPM's own costs. */
export const roomRates = z
  .object({ items: z.array(z.object({ blockId: uuid, ourRate: money }).strict()) })
  .strict();
export type RoomRates = z.infer<typeof roomRates>;
export const roomRateRequest = z.object({ ourRate: rate }).strict();
export type RoomRateRequest = z.infer<typeof roomRateRequest>;

/** How long before its day the wedding's team is told that rooms are to go back (`rooms.release`). */
export const roomReleasePolicy = z.object({
  remindDaysBefore: z.number().int().min(1).max(60).default(7),
});
export type RoomReleasePolicy = z.infer<typeof roomReleasePolicy>;
