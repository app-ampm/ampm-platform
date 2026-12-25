import type { MeResponse, Money, RoomBlock, WeddingRoomBlocks } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for the rooms two hotels hold for a wedding (D-382), with the API that answers for them. Tests only;
 * every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000050${suffix}`;

export const ROOMS = `/projects-admin/weddings/${WEDDING_ID}/room-blocks`;
export const NEW_ID = id("0009");
export const inr = (rupees: number): Money => ({ minor: rupees * 100, currency: "INR" });

export const LAKE: WeddingRoomBlocks["hotels"][number] = {
  id: id("0101"),
  name: "The Lake Pavilion",
  kinds: [
    { id: id("0201"), name: "Lake-view suite", sleeps: 3, rooms: 24 },
    { id: id("0202"), name: "Heritage room", sleeps: 2, rooms: 60 },
  ],
};
export const FORT: WeddingRoomBlocks["hotels"][number] = {
  id: id("0102"),
  name: "Rose Fort",
  kinds: [{ id: id("0203"), name: "Royal room", sleeps: null, rooms: null }],
};

const [SUITE, HERITAGE] = LAKE.kinds;

/** Forty rooms under contract, five of them back already, the rest to go back in January. */
export const roomsFixture = (overrides: Partial<RoomBlock> = {}): RoomBlock => ({
  id: id("0001"),
  hotelId: LAKE.id,
  category: { id: HERITAGE?.id ?? "", name: "Heritage room", sleeps: 2 },
  checkIn: "2027-02-11",
  checkOut: "2027-02-15",
  rooms: 40,
  roomsGivenBack: 5,
  status: "contracted",
  release: { by: "2027-01-12", standing: "later" },
  familyRate: inr(11_000),
  notes: "The ground floor is kept for grandparents.",
  ...overrides,
});

export const SIGNED = roomsFixture();
export const ASKED = roomsFixture({
  id: id("0002"),
  category: { id: SUITE?.id ?? "", name: "Lake-view suite", sleeps: 3 },
  rooms: 12,
  roomsGivenBack: 0,
  status: "requested",
  release: null,
  familyRate: null,
  notes: null,
});

export const teamMe = (role: MeResponse["roles"][number]): MeResponse =>
  weddingsMe([role], { ...ON_IT, features: ["weddings", "guests"] });
/** The wedding's own Project Manager. */
export const leadMe = (): MeResponse => {
  const me = teamMe("PM");
  return { ...me, principal: { ...me.principal, userId: PRIYA_ID, name: "Priya Manager" } };
};

export interface RoomsGiven {
  readonly hotels?: WeddingRoomBlocks["hotels"];
  readonly blocks?: readonly RoomBlock[];
  /** What AMPM pays for the signed ones; null where nobody wrote it down. */
  readonly ourRate?: Money | null;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API for a wedding's rooms: whatever is written, it answers with those it was given. */
export function roomsApi(me: MeResponse, given: RoomsGiven = {}): WeddingsApi {
  const { hotels = [LAKE], blocks = [SIGNED, ASKED], ourRate = inr(9_500), routes = {} } = given;
  const all = () => ok({ hotels, blocks });
  const items = ourRate ? [{ blockId: SIGNED.id, ourRate }] : [];
  return weddingsApi(me, {
    [ROOMS]: all,
    ...Object.fromEntries(
      blocks.flatMap((block) => [
        [`${ROOMS}/${block.id}`, all],
        [`${ROOMS}/${block.id}/our-rate`, () => ok({ items })],
      ]),
    ),
    [`${ROOMS}/our-rates`]: () => ok({ items }),
    ...routes,
  });
}
