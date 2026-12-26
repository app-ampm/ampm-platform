import { keptOwnPath, ownFunctionPath } from "@ampm/api-client";
import type { KeptOwnWeddings, MeResponse } from "@ampm/core";

import { EVERY_FILE } from "../family-files/family-files.fixtures";
import {
  NUMBERS,
  ROOM_NUMBERS,
  TRAVEL_NUMBERS,
  withGuests,
} from "../family-guests/family-guests.fixtures";
import {
  OWN_WEDDING,
  OWN_WEDDING_DETAIL,
  SANGEET,
  SANGEET_DETAIL,
} from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/* A family's phone on the days of their wedding (D-417): who it is of, and the API that answers for them. */

/** One of the two who sign in for the family, with the wedding day switched on. */
export const FAMILY_ME: MeResponse = {
  ...withGuests(ME_SUBSCRIBER),
  features: ["weddings", "guests", "wedding_day"],
};

export const KEPT_OWN: KeptOwnWeddings = {
  weddings: [{ wedding: OWN_WEDDING, from: "2027-02-05", until: "2027-02-16" }],
  closesAfterHours: 72,
  signInEndsAt: null,
};

/** The first evening of the wedding. */
export const FAMILY_NOW = "2027-02-12T06:00:00.000Z";

const data = (value: unknown) => (): Response => jsonResponse({ data: value });

/** Everything a family's phone asks for ahead, and what `extra` answers besides. */
export const familyDayApi = (extra: Readonly<Record<string, Handler>> = {}): typeof fetch =>
  portalApi(FAMILY_ME, {
    "GET /day-phone/own-weddings": data(KEPT_OWN),
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "")}`]: data(OWN_WEDDING_DETAIL),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "/functions")}`]: data({ items: [SANGEET] }),
    [`GET ${ownFunctionPath(OWN_WEDDING.id, SANGEET.id)}`]: data(SANGEET_DETAIL),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "/files")}`]: data({ items: EVERY_FILE }),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "/guests")}`]: data({ numbers: NUMBERS }),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "/travel")}`]: data({ numbers: TRAVEL_NUMBERS }),
    [`GET ${keptOwnPath(OWN_WEDDING.id, "/rooms")}`]: data({ numbers: ROOM_NUMBERS }),
    ...extra,
  });
