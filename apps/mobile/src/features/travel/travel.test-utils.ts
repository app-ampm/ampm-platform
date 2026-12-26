import type {
  HomesWithoutTravelPage,
  HomeWithoutTravel,
  HouseholdTravel,
  Journey,
  MeResponse,
  Traveller,
  WeddingCars,
  WeddingTravel,
} from "@ampm/core";

import { guestsApi, WEDDING, type WeddingsApi } from "../guests/guests.test-utils";
import { ok, type Route } from "../../test/api";

/*
 * Test helpers for the travel page (D-386): two families on one flight, one on a train, and an API that answers for them
 * by path and keeps what was sent. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000080${suffix}`;

export const TRAVEL = `${WEDDING}/travel`;
export const CARS = `${WEDDING}/cars`;
export const FIRST_DAY = "2027-02-12";
export const LAST_DAY = "2027-02-14";

export const travellerFixture = (
  number: string,
  name: string,
  overrides: Partial<Traveller> = {},
): Traveller => ({
  guestId: id(number),
  name,
  ageBand: "adult",
  standing: "coming",
  ...overrides,
});

export const ANIL = travellerFixture("0101", "Anil Rao");
export const SUNITA = travellerFixture("0102", "Sunita Rao");
export const ISHA = travellerFixture("0103", "Isha Rao", { ageBand: "child" });
export const RAOS = { id: id("0901"), name: "Rao family" };
export const JOSHIS = { id: id("0902"), name: "Joshi family" };

export const journeyFixture = (overrides: Partial<Journey> = {}): Journey => ({
  id: id("0001"),
  household: RAOS,
  direction: "arrival",
  mode: "flight",
  number: "6E 2131",
  from: "Mumbai",
  to: "Udaipur",
  date: FIRST_DAY,
  time: "10:40",
  lateBy: null,
  arrivedAt: null,
  needsPickup: true,
  notes: null,
  status: "planned",
  people: [ANIL, SUNITA],
  ...overrides,
});

export const RAO_FLIGHT = journeyFixture();
/** On the Raos' flight, written without the space; one of them has said no since. */
export const JOSHI_FLIGHT = journeyFixture({
  id: id("0002"),
  household: JOSHIS,
  number: "6E2131",
  needsPickup: false,
  notes: "Six suitcases",
  people: [
    travellerFixture("0201", "Nikhil Joshi"),
    travellerFixture("0202", "Lata Joshi", { standing: "not_coming" }),
  ],
});
export const TRAIN = journeyFixture({
  id: id("0003"),
  household: { id: id("0903"), name: "Iyer" },
  mode: "train",
  number: "12963",
  from: "Delhi",
  to: null,
  time: null,
  needsPickup: false,
  people: [travellerFixture("0301", "Lata Iyer")],
});
export const GOING_HOME = journeyFixture({
  id: id("0004"),
  direction: "departure",
  number: "6E 2132",
  from: "Udaipur",
  to: "Mumbai",
  date: "2027-02-15",
  time: "19:05",
});

export const travelFixture = (overrides: Partial<WeddingTravel> = {}): WeddingTravel => ({
  journeys: [RAO_FLIGHT, JOSHI_FLIGHT, TRAIN, GOING_HOME],
  missing: { arrival: 5, departure: 9 },
  ...overrides,
});

export const homeFixture = (overrides: Partial<HouseholdTravel> = {}): HouseholdTravel => ({
  wedding: { dateFrom: FIRST_DAY, dateTo: LAST_DAY },
  people: [ANIL, SUNITA, ISHA],
  journeys: [RAO_FLIGHT],
  ...overrides,
});

const SARA = travellerFixture("0401", "Sara Khan");
const IMRAN = travellerFixture("0402", "Imran Khan");
export const KHANS: HomeWithoutTravel = {
  household: { id: id("0904"), name: "Khan family" },
  people: [SARA, IMRAN].map(({ guestId, name, ageBand }) => ({ guestId, name, ageBand })),
};

interface TravelGiven {
  readonly travel?: WeddingTravel;
  readonly cars?: WeddingCars;
  readonly untold?: HomesWithoutTravelPage;
  /** What each household answers with, by its id. */
  readonly homes?: Readonly<Record<string, HouseholdTravel>>;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API for the travel page; a write answers with no journey, for the page reads them all again. */
export function travelApi(me: MeResponse, given: TravelGiven = {}): WeddingsApi {
  const { travel = travelFixture(), untold, homes = {}, routes = {} } = given;
  const cars = given.cars ?? { cars: [], rides: [] };
  const changed = () => ok({ journeys: [] });
  const all: Record<string, HouseholdTravel> = {
    [RAOS.id]: homeFixture(),
    [KHANS.household.id]: homeFixture({ people: [SARA, IMRAN], journeys: [] }),
    ...homes,
  };
  return guestsApi(me, {
    [TRAVEL]: (init) => (init?.method === "POST" ? changed() : ok(travel)),
    [CARS]: () => ok(cars),
    [`${TRAVEL}/waiting`]: () => ok(untold ?? { items: [KHANS], nextCursor: null }),
    ...Object.fromEntries(
      Object.entries(all).map(([home, read]) => [`${TRAVEL}/homes/${home}`, () => ok(read)]),
    ),
    ...Object.fromEntries(
      travel.journeys.flatMap((journey) => [
        [`${TRAVEL}/${journey.id}`, changed],
        [`${TRAVEL}/${journey.id}/cancel`, changed],
      ]),
    ),
    ...routes,
  });
}
