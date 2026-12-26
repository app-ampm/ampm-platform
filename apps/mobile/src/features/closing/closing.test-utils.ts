import {
  finalAccountMoveRequest,
  type FinalAccount,
  type FinalFigures,
  type MeResponse,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { inr } from "../wedding-rooms/wedding-rooms.test-utils";
import { WEDDING_ID, weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

/* Test helpers for closing a wedding (D-426): made-up figures, and an API that remembers what is done with them. */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000003e${suffix}`;

export const ACCOUNT = `/projects-admin/weddings/${WEDDING_ID}/final-account`;
export const MILESTONE_ID = id("0001");
export const BILL_ID = id("0002");
export const FARAH = { id: id("0011"), name: "Farah Shaikh" };

export const FIGURES: FinalFigures = {
  ...{ agreed: inr(42_00_000), billed: inr(40_00_000), paid: inr(38_00_000), owed: inr(2_00_000) },
  ...{ hotelCost: inr(20_00_000), vendorCost: inr(14_00_000), otherCost: inr(0) },
  ...{ cost: inr(34_00_000), margin: inr(6_00_000), marginPercent: 15 },
};
const { billed, paid, hotelCost, vendorCost, otherCost } = FIGURES;
export const KEPT = { billed, paid, hotelCost, vendorCost, otherCost };

export const accountFixture = (extra: Partial<FinalAccount> = {}): FinalAccount => ({
  ...{ status: "draft", now: FIGURES, kept: null, hasMoved: false },
  ...{ missing: { milestones: [], bills: [] }, unpaid: [] },
  ...{ prepared: null, approved: null, returned: null, needsSecondPerson: true, version: 0 },
  ...extra,
});
export const prepared = (extra: Partial<FinalAccount> = {}): FinalAccount =>
  accountFixture({
    ...{ status: "reconciled", kept: KEPT, version: 1 },
    prepared: { by: FARAH, at: "2027-02-20T06:00:00.000Z" },
    ...extra,
  });

/** The account's API, on which each move counts. */
export function accountApi(
  me: MeResponse,
  start: FinalAccount = accountFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  let now = start;
  const move: Route = (init) => {
    const { status } = finalAccountMoveRequest.parse(JSON.parse(String(init?.body)));
    now = { ...now, status, version: now.version + 1 };
    return ok(now);
  };
  return weddingsApi(me, { [ACCOUNT]: () => ok(now), [`${ACCOUNT}/status`]: move, ...routes });
}
