import type {
  CheckInGuest,
  CheckInHome,
  CheckInList,
  FunctionCheckIns,
  MeResponse,
  WeddingCheckIns,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { dayMe, haldi, sangeet, SANGEET_ID } from "../wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

/* Test helpers for the door of a function (D-422): two households of made-up people, and the API that answers for them. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000003c${suffix}`;

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
export const CHECK_INS = `${WEDDING}/check-ins`;
export const CHECK_IN_LIST = `${WEDDING}/check-in-list`;
export const KAPOORS_ID = id("0001");
export const RAOS_ID = id("0002");
export const ROHAN = id("0011");
export const MEERA = id("0012");
export const SAVITRI = id("0013");
export const LATA = id("0014");

const person = (
  guestId: string,
  firstName: string,
  lastName: string,
  status: CheckInGuest["replies"][number]["status"] | null,
): CheckInGuest => ({
  ...{ id: guestId, salutation: null, firstName, lastName },
  ...{ ageBand: "adult", age: null, dietaryPreference: "veg" },
  replies: status === null ? [] : [{ functionId: SANGEET_ID, status }],
});

/** Two of them come, and one can't. */
export const KAPOORS: CheckInHome = {
  ...{ id: KAPOORS_ID, name: "Kapoor family", side: "groom" },
  guests: [
    person(ROHAN, "Rohan", "Kapoor", "attending"),
    person(MEERA, "Meera", "Kapoor", "attending"),
    person(SAVITRI, "Savitri", "Kapoor", "not_attending"),
  ],
};
/** Nobody asked them to the Sangeet. */
export const RAOS: CheckInHome = {
  ...{ id: RAOS_ID, name: "Rao family", side: "bride" },
  guests: [person(LATA, "Látá", "Rao", null)],
};

export const doorOf = (extra: Partial<FunctionCheckIns> = {}): FunctionCheckIns => ({
  function: sangeet(null).function,
  expected: [ROHAN, MEERA],
  inside: [],
  ...extra,
});
export const ROHAN_IN = { guestId: ROHAN, at: "2027-02-13T13:42:00.000Z", by: "Hanna Roy" };

export const checkInsFixture = (door: FunctionCheckIns = doorOf()): WeddingCheckIns => ({
  functions: [{ function: haldi(null).function, expected: [], inside: [] }, door],
});

/** Somebody of the day's team who has the guests too. */
export const doorMe = (role: MeResponse["roles"][number]): MeResponse => {
  const me = dayMe(role);
  return { ...me, features: [...(me.features ?? []), "guests"] };
};

/** The door, and every press at it, which answers with that function as `after` makes it. */
export function doorApi(
  me: MeResponse,
  {
    door = doorOf(),
    homes = [KAPOORS, RAOS],
    after = door,
    routes = {},
  }: {
    readonly door?: FunctionCheckIns;
    readonly homes?: CheckInList["homes"];
    readonly after?: FunctionCheckIns;
    readonly routes?: Readonly<Record<string, Route>>;
  } = {},
): WeddingsApi {
  return weddingsApi(me, {
    [CHECK_INS]: () => ok(checkInsFixture(door)),
    [CHECK_IN_LIST]: () => ok({ homes }),
    [`${CHECK_INS}/${door.function.id}`]: () => ok(after),
    ...routes,
  });
}
