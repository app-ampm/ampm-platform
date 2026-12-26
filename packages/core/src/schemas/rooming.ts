import { z } from "zod";

import { nightsOf } from "../room-nights";
import { cursorQuery, isoDateTime, optionalText, page, storableText, uuid } from "./common";
import { guestAgeBand } from "./guests";
import { ROOM_NIGHTS_MOST, roomKind } from "./room-blocks";

/*
 * Who sleeps where at a wedding: the rooming board (module K, TW-55, Q19, D-383). A room is one of a hotel's for some
 * nights, with the people in it. AMPM's team puts every guest in a room itself; nothing is given out by the app.
 */

/**
 * Where a room stands (permission-matrix §7): proposed by whoever put people in it, confirmed by the hospitality team.
 * On its own days it is `checked_in` and `checked_out` at the hotel's desk (D-423); nothing makes one `requested` yet.
 * Keep in step with policy.
 */
export const roomAllocationStatus = z.enum([
  "requested",
  "proposed",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
]);
export type RoomAllocationStatus = z.infer<typeof roomAllocationStatus>;

export const ROOMS_ON_BOARD_MOST = 1000;
export const ROOMS_ADDED_MOST = 100;
export const PEOPLE_IN_ROOM_MOST = 12;
export const EXTRA_BEDS_MOST = 4;
const PLACE_MAX = 60;
export const ROOM_NUMBER_MAX = 20;
const KEPT_FOR_MAX = 100;
const NOTES_MAX = 1000;
const WISHES_MAX = 500;

/**
 * Whether somebody who has a room still comes, by what they answered: `gone` is off the guest list. Null for a reader
 * who may not see what guests answered.
 */
export const roomPersonStanding = z.enum(["coming", "maybe", "not_coming", "gone"]);
export type RoomPersonStanding = z.infer<typeof roomPersonStanding>;

/** Whether somebody who has a room, or is on a journey, does not come after all. */
export const hasLeft = ({ standing }: { readonly standing: RoomPersonStanding | null }): boolean =>
  standing === "not_coming" || standing === "gone";

const householdNamed = z.object({ id: uuid, name: z.string() }).strict();

export const roomPerson = z
  .object({
    guestId: uuid,
    name: z.string(),
    ageBand: guestAgeBand,
    household: householdNamed,
    standing: roomPersonStanding.nullable(),
  })
  .strict();
export type RoomPerson = z.infer<typeof roomPerson>;

const place = {
  wing: z.string().nullable(),
  floor: z.string().nullable(),
  /** The hotel's own number, which it often gives only days before. */
  number: z.string().nullable(),
};

export const roomOnBoard = z
  .object({
    id: uuid,
    hotelId: uuid,
    category: z
      .object({ id: uuid, name: z.string(), sleeps: z.number().int().nullable() })
      .strict(),
    ...place,
    checkIn: z.iso.date(),
    /** The morning they leave. */
    checkOut: z.iso.date(),
    extraBeds: z.number().int(),
    isStepFree: z.boolean(),
    /** Booked apart from the rooms the hotel holds for the wedding. */
    isApart: z.boolean(),
    /** Whom it is kept back for; nobody is put in it while it is. */
    keptFor: z.string().nullable(),
    notes: z.string().nullable(),
    status: roomAllocationStatus,
    /** Since when its guests are there, and when they left; each left out until it happened. */
    checkedInAt: isoDateTime.optional(),
    checkedOutAt: isoDateTime.optional(),
    /** The one the room is booked under first. */
    people: z.array(roomPerson),
  })
  .strict();
export type RoomOnBoard = z.infer<typeof roomOnBoard>;

/** Rooms of one kind a hotel holds, without those given back. */
export const heldRooms = z
  .object({
    categoryId: uuid,
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    rooms: z.number().int(),
  })
  .strict();

/**
 * A day somebody is at the wedding while their rooms are not theirs: they come before the first night, or go home after
 * the last (D-396). Some sleep elsewhere first, so the team is told, and nothing is stopped by it.
 */
export const dayWithoutRoom = z
  .object({
    /** The first of their rooms, or the last. */
    roomId: uuid,
    guestId: uuid,
    end: z.enum(["comes_before", "leaves_after"]),
    /** When they come, or go home. */
    day: z.iso.date(),
  })
  .strict();
export type DayWithoutRoom = z.infer<typeof dayWithoutRoom>;

export const weddingRooming = z
  .object({
    /** The wedding's hotels, the main one first, with the kinds of room each has. */
    hotels: z.array(z.object({ id: uuid, name: z.string(), kinds: z.array(roomKind) }).strict()),
    held: z.array(heldRooms),
    /** By hotel, wing, floor and number. Rooms that were taken off are not among them. */
    rooms: z.array(roomOnBoard),
    /** From today on, the earliest first; none for a reader who may not see how guests travel. */
    daysWithoutRoom: z.array(dayWithoutRoom),
  })
  .strict();
export type WeddingRooming = z.infer<typeof weddingRooming>;

/** Every room a change of the board touched, as it then stands; one that was taken off is `cancelled`. */
export const roomsChanged = z.object({ rooms: z.array(roomOnBoard) }).strict();
export type RoomsChanged = z.infer<typeof roomsChanged>;

const roomFields = z
  .object({
    categoryId: uuid,
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    wing: optionalText(PLACE_MAX),
    floor: optionalText(PLACE_MAX),
    extraBeds: z.number().int().min(0).max(EXTRA_BEDS_MOST),
    isStepFree: z.boolean(),
    isApart: z.boolean(),
    keptFor: optionalText(KEPT_FOR_MAX),
    notes: optionalText(NOTES_MAX),
  })
  .strict();

export const roomNumber = optionalText(ROOM_NUMBER_MAX);

/** One room for each number; null is a room whose number the hotel has not given yet. */
export const roomsAddRequest = roomFields
  .extend({ numbers: z.array(roomNumber).min(1).max(ROOMS_ADDED_MOST) })
  .strict();
export type RoomsAddRequest = z.infer<typeof roomsAddRequest>;
export type RoomsAddInput = z.input<typeof roomsAddRequest>;

/** Only what changes. */
export const roomUpdateRequest = roomFields
  .extend({ number: roomNumber })
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type RoomUpdateRequest = z.infer<typeof roomUpdateRequest>;

const eachOnce = (ids: readonly string[]): boolean => new Set(ids).size === ids.length;

/**
 * Everybody who then sleeps in the room, whoever it is booked under first. Somebody who has another room for those
 * nights is refused, unless `isMove` says that they leave it.
 */
export const roomPeopleRequest = z
  .object({
    guestIds: z.array(uuid).max(PEOPLE_IN_ROOM_MOST).refine(eachOnce, "Name each guest once"),
    isMove: z.boolean().default(false),
  })
  .strict();
export type RoomPeopleRequest = z.infer<typeof roomPeopleRequest>;
export type RoomPeopleInput = z.input<typeof roomPeopleRequest>;

/** Rooms that are confirmed, need another look, or are taken off the board, all of them or none. */
export const roomStatusRequest = z
  .object({
    roomIds: z.array(uuid).min(1).max(ROOMS_ON_BOARD_MOST).refine(eachOnce, "Name each room once"),
    status: z.enum(["proposed", "confirmed", "cancelled"]),
  })
  .strict();
export type RoomStatusRequest = z.infer<typeof roomStatusRequest>;

/** Whether a household wants a room of the wedding's, as they said or as the team knows. */
export const roomNeed = z.enum(["unknown", "yes", "no"]);
export type RoomNeed = z.infer<typeof roomNeed>;

/** What a household said of where it stays: "two double beds", "ground floor, please". */
export const householdStay = z
  .object({ needsRoom: roomNeed, wishes: z.string().nullable() })
  .strict();
export type HouseholdStay = z.infer<typeof householdStay>;
export const householdStayRequest = z
  .object({ needsRoom: roomNeed, wishes: optionalText(WISHES_MAX) })
  .strict();
export type HouseholdStayRequest = z.infer<typeof householdStayRequest>;

/** Where one household sleeps: every room somebody of it is in, and what it said. */
export const householdRooms = z
  .object({
    ...householdStay.shape,
    /** The wedding's hotels, for the names of those the rooms are at. */
    hotels: z.array(z.object({ id: uuid, name: z.string() }).strict()),
    rooms: z.array(roomOnBoard),
  })
  .strict();
export type HouseholdRooms = z.infer<typeof householdRooms>;

/** A household with somebody who comes and has no room. */
export const homeWithoutRoom = z
  .object({
    household: householdNamed,
    /** Those of it who come and have none, the main contact first. */
    people: z.array(roomPerson.pick({ guestId: true, name: true, ageBand: true }).strict()),
    ...householdStay.shape,
  })
  .strict();
export type HomeWithoutRoom = z.infer<typeof homeWithoutRoom>;

export const homesWithoutRoomQuery = cursorQuery
  .extend({
    search: storableText().min(1).max(100).optional(),
    /** `not_needed` are those who sleep elsewhere, for a slip of the hand to be put right. */
    show: z.enum(["waiting", "not_needed"]).default("waiting"),
  })
  .strict();
export type HomesWithoutRoomQuery = z.infer<typeof homesWithoutRoomQuery>;
export type HomesWithoutRoomInput = z.input<typeof homesWithoutRoomQuery>;

export const homesWithoutRoomPage = page(homeWithoutRoom)
  .extend({
    /** How many people have no room yet, and how many homes sleep elsewhere, whatever is searched for. */
    counts: z.object({ guests: z.number().int(), notNeeded: z.number().int() }).strict(),
  })
  .strict();
export type HomesWithoutRoomPage = z.infer<typeof homesWithoutRoomPage>;

/**
 * What is wrong with a room's nights, on the server and in the app's form alike.
 *
 * @example
 * roomStayFaults({ checkIn: "2027-02-12", checkOut: "2027-02-12" }); // [{ path: "checkOut", message: "…" }]
 */
export function roomStayFaults(stay: {
  readonly checkIn: string;
  readonly checkOut: string;
}): { readonly path: "checkOut"; readonly message: string }[] {
  const nights = nightsOf(stay);
  if (nights === 0) return [{ path: "checkOut", message: "Choose a day after the first night" }];
  return nights > ROOM_NIGHTS_MOST
    ? [{ path: "checkOut", message: `Choose ${ROOM_NIGHTS_MOST} nights at most` }]
    : [];
}
