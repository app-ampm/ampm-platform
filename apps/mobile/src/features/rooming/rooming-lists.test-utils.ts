import type { HotelRoomingList, TakenRoomingList } from "@ampm/core";

import { WEDDING } from "../guests/guests.test-utils";
import { LAKE } from "./rooming.test-utils";

/* Test helpers for the list a hotel gets of its rooms (D-385). Tests only; every name is made up. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000061${suffix}`;

export const LISTS = `${WEDDING}/rooming-lists`;
const ASHA = { id: id("0001"), name: "Asha Nair" };

export const TAKEN: TakenRoomingList = {
  id: id("0101"),
  rooms: 12,
  guests: 31,
  takenAt: "2027-02-01T09:00:00.000Z",
  takenBy: ASHA,
};

/** Twelve rooms confirmed, and nobody has taken the list yet. */
export const listFixture = (overrides: Partial<HotelRoomingList> = {}): HotelRoomingList => ({
  hotel: { id: LAKE.id, name: LAKE.name },
  now: { rooms: 12, guests: 31, apart: 0 },
  leftOut: { unconfirmed: 0, kept: 0, leavers: 0 },
  taken: null,
  given: [],
  since: null,
  ...overrides,
});

export const GIVEN: HotelRoomingList["given"][number] = {
  ...TAKEN,
  givenTo: "Reservations",
  givenAt: "2027-02-02T09:00:00.000Z",
  givenBy: ASHA,
};
