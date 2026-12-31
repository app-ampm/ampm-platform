import type {
  HomesWithoutRoomPage,
  HomeWithoutRoom,
  MeResponse,
  RoomOnBoard,
  RoomPerson,
  WeddingRooming,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { ASKED, FORT, inr, LAKE, ROOMS, SIGNED } from "../wedding-rooms/wedding-rooms.test-utils";
import { guestsApi, guestsMe, WEDDING, type WeddingsApi } from "../guests/guests.test-utils";

export { FORT, LAKE } from "../wedding-rooms/wedding-rooms.test-utils";

/*
 * Test helpers for the rooming board (D-383): a hotel with two wings, two homes without a room, and an API that answers
 * for them by path and keeps what was sent. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000060${suffix}`;

export const BOARD = `${WEDDING}/rooms`;
export const SUITE_ID = LAKE.kinds[0]?.id ?? "";
export const HERITAGE_ID = LAKE.kinds[1]?.id ?? "";

export const personFixture = (
  number: string,
  name: string,
  overrides: Partial<RoomPerson> = {},
): RoomPerson => ({
  guestId: id(number),
  name,
  ageBand: "adult",
  household: { id: id("0901"), name: "Kapoor family" },
  standing: "coming",
  ...overrides,
});

export const ROHAN = personFixture("0101", "Rohan Kapoor");
export const MEERA = personFixture("0102", "Meera Kapoor");
export const VED = personFixture("0103", "Ved Kapoor", { ageBand: "infant" });

/** A lake-view suite on the second floor of the Lake wing, for three, with nobody in it. */
export const roomFixture = (overrides: Partial<RoomOnBoard> = {}): RoomOnBoard => ({
  id: id("0001"),
  hotelId: LAKE.id,
  category: { id: SUITE_ID, name: "Lake-view suite", sleeps: 3 },
  wing: "Lake wing",
  floor: "Second floor",
  number: "212",
  checkIn: "2027-02-11",
  checkOut: "2027-02-15",
  extraBeds: 0,
  isStepFree: false,
  isApart: false,
  keptFor: null,
  notes: null,
  status: "proposed",
  people: [],
  ...overrides,
});

const HERITAGE = { id: HERITAGE_ID, name: "Heritage room", sleeps: 2 };

/** Confirmed, with two adults and a baby. */
export const FULL = roomFixture({
  id: id("0002"),
  number: "211",
  status: "confirmed",
  people: [ROHAN, MEERA, VED],
});
export const EMPTY = roomFixture();
export const STEP_FREE = roomFixture({
  id: id("0003"),
  category: HERITAGE,
  number: "14",
  floor: "Ground floor",
  isStepFree: true,
});
export const KEPT = roomFixture({ id: id("0004"), number: "15", keptFor: "the couple" });
/** Its one guest has said no since. */
export const LEFT = roomFixture({
  id: id("0005"),
  number: "111",
  floor: "First floor",
  category: HERITAGE,
  people: [
    personFixture("0104", "Nikhil Joshi", {
      household: { id: id("0902"), name: "Joshi family" },
      standing: "not_coming",
    }),
  ],
});
export const GARDEN = roomFixture({
  id: id("0006"),
  number: null,
  wing: "Garden wing",
  floor: null,
  category: HERITAGE,
});

export const boardFixture = (overrides: Partial<WeddingRooming> = {}): WeddingRooming => ({
  hotels: [LAKE],
  held: [
    { categoryId: SUITE_ID, checkIn: "2027-02-11", checkOut: "2027-02-15", rooms: 12 },
    { categoryId: HERITAGE_ID, checkIn: "2027-02-11", checkOut: "2027-02-15", rooms: 35 },
  ],
  rooms: [FULL, EMPTY, STEP_FREE, KEPT, LEFT, GARDEN],
  daysWithoutRoom: [],
  ...overrides,
});

export const TWO_HOTELS = boardFixture({
  hotels: [LAKE, FORT],
  rooms: [FULL, roomFixture({ id: id("0007"), hotelId: FORT.id, wing: null, number: "7" })],
});

/** Four of a family, who would like to be on the ground floor. */
export const RAO: HomeWithoutRoom = {
  household: { id: id("0903"), name: "Rao family" },
  people: [
    { guestId: id("0201"), name: "Anil Rao", ageBand: "adult" },
    { guestId: id("0202"), name: "Sunita Rao", ageBand: "adult" },
    { guestId: id("0203"), name: "Isha Rao", ageBand: "child" },
    { guestId: id("0204"), name: "Dev Rao", ageBand: "child" },
  ],
  needsRoom: "yes",
  wishes: "The ground floor, please",
};
export const LATA: HomeWithoutRoom = {
  household: { id: id("0904"), name: "Iyer" },
  people: [{ guestId: id("0205"), name: "Lata Iyer", ageBand: "adult" }],
  needsRoom: "unknown",
  wishes: null,
};

export const waitingFixture = (
  overrides: Partial<HomesWithoutRoomPage> = {},
): HomesWithoutRoomPage => ({
  items: [RAO, LATA],
  nextCursor: null,
  counts: { guests: 5, notNeeded: 2 },
  ...overrides,
});

/** What the hotels hold, for the panel beside the board: some under contract, some only asked for. */
export const heldRoutes: Readonly<Record<string, Route>> = {
  [ROOMS]: () => ok({ hotels: [LAKE], blocks: [SIGNED, ASKED] }),
  [`${ROOMS}/our-rates`]: () => ok({ items: [{ blockId: SIGNED.id, ourRate: inr(9_500) }] }),
};

export interface RoomingGiven {
  readonly board?: WeddingRooming;
  readonly waiting?: HomesWithoutRoomPage;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** Somebody of the wedding's team in that role, with both switches on. */
export const teamMe = (role: MeResponse["roles"][number]): MeResponse => guestsMe([role], ON_IT);

/** The API for the board: a write answers with the rooms of the board as they were, for the screen reads it again. */
export function roomingApi(me: MeResponse, given: RoomingGiven = {}): WeddingsApi {
  const { board = boardFixture(), waiting = waitingFixture(), routes = {} } = given;
  const changed = () => ok({ rooms: [] });
  return guestsApi(me, {
    [ROOMS]: () => ok({ hotels: board.hotels, blocks: [] }),
    [BOARD]: (init) => (init?.method === "POST" ? changed() : ok(board)),
    [`${BOARD}/waiting`]: () => ok(waiting),
    [`${BOARD}/status`]: changed,
    ...Object.fromEntries(
      board.rooms.flatMap((room) => [
        [`${BOARD}/${room.id}`, changed],
        [`${BOARD}/${room.id}/people`, changed],
      ]),
    ),
    ...routes,
  });
}
