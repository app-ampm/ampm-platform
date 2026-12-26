import type {
  DepartureRequest,
  LeavingHome,
  LeavingPerson,
  MeResponse,
  WeddingDepartures,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import type { WeddingsApi } from "../guests/guests.test-utils";
import { WEDDING_ID } from "../weddings/weddings.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { ANIL, GOING_HOME, JOSHI_FLIGHT, SUNITA, travelApi } from "../travel/travel.test-utils";

/*
 * Test helpers for the days the guests go home (D-424): a family that flies, one of whom nobody knows how it goes, and an
 * API that remembers who was said to have left. Tests only; every name and number is made up.
 */

export const DEPARTURES = `/projects-admin/weddings/${WEDDING_ID}/departures`;
export const HOME_DAY = GOING_HOME.date;
export const DAY_BEFORE = "2027-02-14";
/** 10:52 of the day they go. */
export const LEFT_AT = `${HOME_DAY}T05:22:00.000Z`;

export const leavingPerson = (
  { guestId, name }: Pick<LeavingPerson, "guestId" | "name">,
  said: Partial<LeavingPerson> = {},
): LeavingPerson => ({
  ...{ guestId, name, ageBand: "adult", standing: "here", at: null, by: null },
  ...said,
});

const ROOM_214 = {
  ...{ hotel: "Lake Pavilion", kind: "Deluxe Room", number: "214", isConfirmed: true },
  keyBackAt: null,
};

/** They fly at 19:05. */
export const RAOS: LeavingHome = {
  household: GOING_HOME.household,
  date: HOME_DAY,
  journeyId: GOING_HOME.id,
  people: [leavingPerson(ANIL), leavingPerson(SUNITA)],
  ring: { name: SUNITA.name, phone: "+919829011102" },
  rooms: [ROOM_214],
};
const ASHA = { guestId: "018f0000-0000-7000-8000-00000000a5a1", name: "Asha Joshi" };
/** Their room ends that morning, and nobody wrote down how they go. */
export const JOSHIS: LeavingHome = {
  household: JOSHI_FLIGHT.household,
  date: HOME_DAY,
  journeyId: null,
  people: [leavingPerson(ASHA)],
  ring: null,
  rooms: [{ ...ROOM_214, number: "215" }],
};

export const departuresFixture = (homes: readonly LeavingHome[] = [RAOS, JOSHIS]) => ({
  ...{ from: "2027-02-11", homes: [...homes] },
});

/** Somebody of the team who has the day too. */
export const seeOffMe = (role: MeResponse["roles"][number]): MeResponse => {
  const me = teamMe(role);
  return { ...me, features: [...(me.features ?? []), "wedding_day"] };
};

const said = ({ outcome }: DepartureRequest): Partial<LeavingPerson> =>
  outcome === null
    ? { standing: "here", at: null, by: null }
    : { standing: outcome, at: outcome === "left" ? LEFT_AT : null, by: "Hanna Roy" };

/** The travel page's API with the departures, on which a press counts. */
export function departuresApi(
  me: MeResponse,
  start: WeddingDepartures = departuresFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  let now = start;
  return travelApi(me, {
    routes: {
      [DEPARTURES]: (init) => {
        if (init?.method !== "PUT") return ok(now);
        const body: DepartureRequest = JSON.parse(String(init.body));
        const people = (home: LeavingHome): LeavingPerson[] =>
          home.people.map((person) =>
            body.guestIds.includes(person.guestId) ? { ...person, ...said(body) } : person,
          );
        now = { ...now, homes: now.homes.map((home) => ({ ...home, people: people(home) })) };
        return ok(now);
      },
      ...routes,
    },
  });
}
