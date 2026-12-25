import type {
  ClientGuestNumbers,
  ClientHousehold,
  ClientHouseholdDetail,
  ClientHouseholdRooms,
  ClientRoomNumbers,
  MeResponse,
} from "@ampm/core";

import { onWedding, OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/* A family's guests for the tests of their page (CP-31, D-377). Tests only. */

const id = (last: string): string => `018f0000-0000-7000-8000-00000009${last.padStart(4, "0")}`;

/** `me` of a family once guests are switched on too. */
export const withGuests = (me: MeResponse): MeResponse => ({
  ...onWedding(me),
  features: ["weddings", "guests"],
});

export const NUMBERS: ClientGuestNumbers = {
  people: { invited: 342, coming: 251, notComing: 17, waiting: 74 },
  sides: { bride: 142, groom: 109, others: 0 },
  children: 24,
  households: 118,
  functions: [
    {
      id: id("1"),
      name: "Mehendi",
      kind: "mehendi",
      date: "2027-02-12",
      startTime: "16:00",
      coming: 168,
      veg: 102,
      nonVeg: 66,
      children: 21,
    },
    {
      id: SANGEET.id,
      name: "Sangeet",
      kind: "sangeet",
      date: "2027-02-13",
      startTime: "19:30",
      coming: 236,
      veg: 0,
      nonVeg: 0,
      children: 0,
    },
  ],
};

export const KAPOOR: ClientHousehold = {
  id: id("a1"),
  name: "Kapoor family",
  side: "bride",
  people: 4,
  reply: "coming",
};
export const NAIR: ClientHousehold = {
  id: id("a2"),
  name: "Nair family",
  side: "groom",
  people: 1,
  reply: "waiting",
};

export const KAPOORS: ClientHouseholdDetail = {
  ...KAPOOR,
  guests: [
    {
      id: id("b1"),
      name: "Meera Kapoor",
      answers: [
        { id: id("1"), name: "Mehendi", reply: "coming" },
        { id: SANGEET.id, name: "Sangeet", reply: "not_coming" },
      ],
    },
  ],
};

/** Five of the 47 rooms the hotel holds. */
export const ROOM_NUMBERS: ClientRoomNumbers = {
  held: 47,
  given: 5,
  guests: 9,
  children: 2,
  waiting: 93,
  elsewhere: 0,
  kinds: [
    { hotel: "The Lake Pavilion", name: "Heritage room", held: 35, given: 2 },
    { hotel: "The Lake Pavilion", name: "Lake-view suite", held: 12, given: 3 },
  ],
};

export const KAPOOR_ROOMS: ClientHouseholdRooms = {
  standing: "given",
  rooms: [
    {
      id: id("c1"),
      hotel: "The Lake Pavilion",
      kind: "Lake-view suite",
      checkIn: "2027-02-11",
      checkOut: "2027-02-15",
      people: ["Meera Kapoor", "Rohan Kapoor"],
    },
  ],
};

export const ROOMS_PATH = `/projects/weddings/${OWN_WEDDING.id}/rooms`;
export const GUESTS_PATH = `/projects/weddings/${OWN_WEDDING.id}/guests`;

export interface GuestsShown {
  readonly me?: MeResponse;
  readonly numbers?: ClientGuestNumbers | null;
  readonly households?: readonly ClientHousehold[];
  readonly rooms?: ClientRoomNumbers;
  readonly extra?: Readonly<Record<string, Handler>>;
}

const data =
  (value: unknown): Handler =>
  () =>
    jsonResponse({ data: value });

/** The API of a family with guests to read, and every address the page asked it for. */
export function familyGuestsApi({
  me = withGuests(ME_SUBSCRIBER),
  numbers = NUMBERS,
  households = [KAPOOR, NAIR],
  rooms = ROOM_NUMBERS,
  extra = {},
}: GuestsShown = {}): { readonly fetch: typeof fetch; readonly asked: readonly URL[] } {
  const asked: URL[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    [`GET ${GUESTS_PATH}`]: data({ numbers }),
    [`GET ${GUESTS_PATH}/households`]: data({ items: households, nextCursor: null }),
    [`GET ${GUESTS_PATH}/households/${KAPOOR.id}`]: data(KAPOORS),
    [`GET ${ROOMS_PATH}`]: data({ numbers: rooms }),
    [`GET ${ROOMS_PATH}/households/${KAPOOR.id}`]: data(KAPOOR_ROOMS),
    ...extra,
  });
  const noting: typeof fetch = (input, init) => {
    asked.push(new URL(input instanceof Request ? input.url : String(input)));
    return api(input, init);
  };
  return { asked, fetch: noting };
}
