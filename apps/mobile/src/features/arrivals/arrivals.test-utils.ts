import type { ArrivalsDay, Journey, MeResponse } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { carsFixture } from "../cars/cars.test-utils";
import type { WeddingsApi } from "../guests/guests.test-utils";
import {
  FIRST_DAY,
  JOSHI_FLIGHT,
  RAO_FLIGHT,
  TRAIN,
  TRAVEL,
  travelApi,
  travelFixture,
} from "../travel/travel.test-utils";

/*
 * Test helpers for the day of arrivals (D-390): whom to ring and where they sleep, and an API that marks who is here. Tests
 * only; every name and number is made up.
 */

/** The Raos have a room and a number; the Joshis neither. */
export const homesFixture = (overrides: Partial<ArrivalsDay> = {}): ArrivalsDay => ({
  date: FIRST_DAY,
  homes: [
    {
      journeyId: RAO_FLIGHT.id,
      ring: { name: "Sunita Rao", phone: "+919829011102" },
      rooms: [
        { hotel: "Lake Pavilion", kind: "Deluxe Room", number: "214", isConfirmed: true },
        { hotel: "Lake Pavilion", kind: "Lake Suite", number: null, isConfirmed: false },
      ],
    },
    { journeyId: JOSHI_FLIGHT.id, ring: null, rooms: [] },
  ],
  ...overrides,
});

interface ArrivalsGiven {
  readonly journeys?: readonly Journey[];
  readonly homes?: ArrivalsDay;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The travel page's API with the day's homes, on which a press marks a household and a new time counts for its flight. */
export function arrivalsApi(me: MeResponse, given: ArrivalsGiven = {}): WeddingsApi {
  const { homes = homesFixture(), routes = {} } = given;
  let journeys = [...(given.journeys ?? travelFixture().journeys)];
  const change =
    <Body>(ids: readonly string[], to: (body: Body) => Partial<Journey>): Route =>
    (init) => {
      const changes = to(JSON.parse(String(init?.body)));
      const isOne = ({ id }: Journey): boolean => ids.includes(id);
      journeys = journeys.map((each) => (isOne(each) ? { ...each, ...changes } : each));
      return ok({ journeys: journeys.filter(isOne) });
    };
  const here = ({ isHere }: { readonly isHere: boolean }) => ({
    arrivedAt: isHere ? "2027-02-12T05:22:00.000Z" : null,
  });
  const late = ({ time }: { readonly time: string | null }) => ({
    lateBy: time === null ? null : 40,
  });
  return travelApi(me, {
    cars: carsFixture(),
    routes: {
      [TRAVEL]: () => ok(travelFixture({ journeys })),
      [`${TRAVEL}/arrivals`]: () => ok(homes),
      ...Object.fromEntries(
        [RAO_FLIGHT, JOSHI_FLIGHT, TRAIN].map(({ id }) => [
          `${TRAVEL}/${id}/arrived`,
          change([id], here),
        ]),
      ),
      // The two families on one flight are late together.
      [`${TRAVEL}/${JOSHI_FLIGHT.id}/late`]: change([RAO_FLIGHT.id, JOSHI_FLIGHT.id], late),
      ...routes,
    },
  });
}
