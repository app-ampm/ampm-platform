import {
  lostItemAddRequest,
  lostItemMoveRequest,
  lostItemUpdateRequest,
  type LostItem,
  type LostItemMoveRequest,
  type MeResponse,
  type WeddingLostProperty,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { haldi, sangeet, SANGEET_ID } from "../wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

/* Test helpers for what was found at a wedding (D-425): made-up things, and an API that remembers what is done with them. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000003d${suffix}`;

export const LOST = `/projects-admin/weddings/${WEDDING_ID}/lost-property`;
export const EARRING_ID = id("0001");
export const SHAWL_ID = id("0002");
export const CHARGER_ID = id("0003");
export const NEW_ID = id("0009");
export const MEERA = {
  ...{ guestId: "018f0000-0000-7000-8000-0000003c0012", name: "Meera Kapoor" },
  household: "Kapoor family",
};

export const lostItem = (extra: Partial<LostItem> = {}): LostItem => ({
  ...{ id: EARRING_ID, what: "Gold earring", place: "By the stage", functionId: SANGEET_ID },
  ...{ foundOn: "2027-02-13", keptAt: "Hospitality desk", status: "logged", owner: null },
  ...{ outcome: null, settledAt: null, by: "Hanna Roy", photos: [], version: 1 },
  ...extra,
});
export const SHAWL = lostItem({
  ...{ id: SHAWL_ID, what: "Red shawl", status: "claimed", owner: MEERA, version: 2 },
});
export const CHARGER = lostItem({
  ...{ id: CHARGER_ID, what: "Phone charger", functionId: null, status: "disposed" },
  ...{ outcome: "Left with the front desk", settledAt: "2027-02-15T06:00:00.000Z", version: 3 },
});

export const lostFixture = (items: readonly LostItem[] = [lostItem(), SHAWL, CHARGER]) => ({
  functions: [haldi(null).function, sangeet(null).function],
  items: [...items],
});

const bodyOf = (init: RequestInit | undefined): unknown => JSON.parse(String(init?.body));

/** What a move leaves on one, as the server has it. */
function moved({ status, owner, outcome }: LostItemMoveRequest): Partial<LostItem> {
  const stranger = owner && "name" in owner ? owner.name : null;
  const known = owner && "guestId" in owner ? MEERA : null;
  const isSettled = status === "returned" || status === "disposed";
  return {
    ...{
      status,
      outcome: outcome ?? null,
      settledAt: isSettled ? "2027-02-15T07:00:00.000Z" : null,
    },
    owner: stranger === null ? known : { guestId: null, household: null, name: stranger },
  };
}

/** The page's API, on which each write counts. */
export function lostApi(
  me: MeResponse,
  start: WeddingLostProperty = lostFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  let now = start;
  const change = (itemId: string, patch: Partial<LostItem>) => {
    const items = now.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item));
    now = { ...now, items };
    return ok(now);
  };
  const one = (itemId: string): Record<string, Route> => ({
    [`${LOST}/${itemId}`]: (init) => change(itemId, lostItemUpdateRequest.parse(bodyOf(init))),
    [`${LOST}/${itemId}/status`]: (init) =>
      change(itemId, moved(lostItemMoveRequest.parse(bodyOf(init)))),
  });
  const list: Route = (init) => {
    if (init?.method !== "POST") return ok(now);
    const item = lostItem({ ...lostItemAddRequest.parse(bodyOf(init)), id: NEW_ID });
    now = { ...now, items: [item, ...now.items] };
    return ok(now);
  };
  return weddingsApi(me, {
    [LOST]: list,
    ...one(EARRING_ID),
    ...one(SHAWL_ID),
    ...one(CHARGER_ID),
    ...one(NEW_ID),
    ...routes,
  });
}
