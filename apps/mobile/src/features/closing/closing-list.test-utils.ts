import {
  closingAnswerRequest,
  closingAskRequest,
  closingKey,
  closingTickRequest,
  type ClosingItem,
  type ClosingKey,
  type ClosingList,
  type MeResponse,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { WEDDING_ID, weddingFixture, type WeddingsApi } from "../weddings/weddings.test-utils";
import { accountApi, prepared } from "./closing.test-utils";

/* Test helpers for the closing list (D-427): made-up items, and an API that remembers what is done with them. */

export const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
export const LIST = `${WEDDING}/closing-list`;
export const STILL_HERE = "Meera Kapoor hasn’t left yet";

type Extra = Partial<Record<ClosingKey, Partial<ClosingItem>>>;
export type Leave = NonNullable<ClosingItem["exception"]>;

/** One item, nothing of it open and not ticked, unless it says otherwise. */
export const itemFixture = (key: ClosingKey, extra: Partial<ClosingItem> = {}): ClosingItem => ({
  ...{ key, isTicked: false, tickedBy: null, tickedAt: null, open: null, exception: null },
  ...{ version: 1, ...extra },
});

export const TICKED = {
  ...{ isTicked: true, tickedBy: "Hanna Dsouza", tickedAt: "2027-02-19T06:00:00.000Z" },
} as const;

export const leaveFixture = (extra: Partial<Leave> = {}): Leave => ({
  ...{ status: "asked", reason: "Nobody has claimed it", cover: "The hotel keeps it for a year" },
  ...{ askedBy: "Hanna Dsouza", askedAt: "2027-02-19T07:00:00.000Z" },
  ...{ answer: null, answeredBy: null, answeredAt: null, ...extra },
});

export function listFixture(
  extra: Extra = {},
  {
    keys = closingKey.options,
    ...rest
  }: Partial<ClosingList> & { keys?: readonly ClosingKey[] } = {},
): ClosingList {
  const items = keys.map((key) => itemFixture(key, extra[key]));
  return { items, settled: 0, total: 8, closedOn: null, readUntil: "2027-05-20", ...rest };
}

/** Every item ticked, with nothing open. */
export const settledList = (): ClosingList =>
  listFixture(Object.fromEntries(closingKey.options.map((key) => [key, TICKED])), { settled: 8 });

/** The closing page's API: a change of an item is there at the next answer. */
export function closingApi(
  me: MeResponse,
  start: ClosingList = listFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  let now = start;
  const change = (key: ClosingKey, next: (item: ClosingItem) => Partial<ClosingItem>) => {
    const items = now.items.map((item) =>
      item.key === key ? { ...item, ...next(item), version: item.version + 1 } : item,
    );
    now = { ...now, items };
    return ok(now);
  };
  const bodyOf = (init: RequestInit | undefined): unknown => JSON.parse(String(init?.body));
  const routesOf = (key: ClosingKey): Record<string, Route> => ({
    [`${LIST}/${key}`]: (init) => {
      const { isTicked } = closingTickRequest.parse(bodyOf(init));
      return change(key, () => (isTicked ? TICKED : { isTicked, tickedBy: null, tickedAt: null }));
    },
    [`${LIST}/${key}/exception`]: (init) => {
      if (init?.method === "DELETE") return change(key, () => ({ exception: null }));
      const { reason, cover } = closingAskRequest.parse(bodyOf(init));
      return change(key, () => ({ exception: leaveFixture({ reason, cover }) }));
    },
    [`${LIST}/${key}/exception/answer`]: (init) => {
      const { isAllowed, answer } = closingAnswerRequest.parse(bodyOf(init));
      const status = isAllowed ? "allowed" : "refused";
      const given = { ...leaveFixture({ status, answer }), answeredBy: "Asha Rao" };
      return change(key, () => ({ exception: given }));
    },
  });
  return accountApi(me, prepared(), {
    [LIST]: () => ok(now),
    ...Object.assign({}, ...closingKey.options.map(routesOf)),
    [`${WEDDING}/close`]: () => ok(weddingFixture({ status: "closed" })),
    [`${WEDDING}/reopen`]: () => ok(weddingFixture({ status: "closure" })),
    ...routes,
  });
}
