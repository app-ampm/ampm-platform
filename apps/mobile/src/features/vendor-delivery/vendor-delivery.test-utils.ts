import type {
  MeResponse,
  SupplierContract,
  VendorDeliverable,
  VendorDelivery,
  VendorOptionItem,
  WeddingBill,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import {
  CONTRACTS,
  contractAt,
  WITH_FLORIST,
} from "../wedding-contracts/wedding-contracts.test-utils";
import { SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import { BILLS, billsOf, FLORIST_BILL } from "../wedding-payments/wedding-payments.test-utils";
import {
  CHOSEN,
  KABIR,
  optionsApi,
  WEDDING_VENDORS,
  type FamilyStanding,
} from "../wedding-vendors/wedding-vendors.test-utils";
import type { WeddingsApi } from "../weddings/weddings.test-utils";

/*
 * Test helpers for what a chosen vendor brings and what AMPM has on paper with it (D-335): a photographer with a film
 * under way and an album to come. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000012${suffix}`;

export const UNDER_CONTRACT: VendorOptionItem = { ...CHOSEN, status: "contracted" };
export const AT_WORK: VendorOptionItem = { ...CHOSEN, status: "delivering" };
export const VENDOR = `${WEDDING_VENDORS}/${CHOSEN.id}`;
export const DELIVERABLES = `${VENDOR}/deliverables`;

export const deliverableFixture = (
  overrides: Partial<VendorDeliverable> = {},
): VendorDeliverable => ({
  id: id("0001"),
  title: "The wedding album",
  function: null,
  dueDate: "2027-03-20",
  dueTime: null,
  status: "pending",
  notes: null,
  delivered: null,
  accepted: null,
  toPutRight: null,
  updatedAt: "2026-11-05T06:30:00.000Z",
  ...overrides,
});

const seen = (at: string) => ({ at, by: KABIR });

export const ALBUM = deliverableFixture();
/** Its day has gone, and it has not come. */
export const TEASER = deliverableFixture({
  id: id("0002"),
  title: "A film for the invitation",
  function: { id: SANGEET.id, name: SANGEET.name, functionDate: SANGEET.functionDate },
  dueDate: "2026-11-04",
  dueTime: "18:00",
  status: "in_progress",
  notes: "One minute, with music.",
});
export const HERE = deliverableFixture({
  id: id("0003"),
  title: "The first pictures",
  status: "delivered",
  delivered: seen("2026-11-05T06:30:00.000Z"),
});
export const RIGHT = deliverableFixture({
  id: id("0004"),
  title: "The save-the-date",
  status: "accepted",
  delivered: seen("2026-11-03T06:30:00.000Z"),
  accepted: seen("2026-11-04T06:30:00.000Z"),
});

/** A contract with the photographer, not signed yet; and one with somebody who is none of the wedding's vendors. */
export const WITH_FRAMES: SupplierContract = {
  ...WITH_FLORIST,
  id: id("0011"),
  title: "Photographs of the whole wedding",
  supplier: { hotelId: null, optionId: CHOSEN.id, name: "Monsoon Frames" },
  lines: [],
};
export const FRAMES_BILL: WeddingBill = {
  ...FLORIST_BILL,
  id: id("0021"),
  supplier: WITH_FRAMES.supplier,
  number: "MF-12",
  line: null,
};

interface Shown {
  readonly items?: readonly VendorDeliverable[];
  readonly finished?: VendorDelivery["finished"];
  readonly contracts?: readonly SupplierContract[];
  readonly bills?: readonly WeddingBill[];
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The API for one vendor the family chose. Every write answers with the list, or the paper, as it stood. */
export function deliveryApi(
  me: MeResponse,
  option: VendorOptionItem = AT_WORK,
  {
    items = [TEASER, ALBUM],
    finished = null,
    contracts = [WITH_FRAMES, WITH_FLORIST],
    bills = [FRAMES_BILL, FLORIST_BILL],
    routes = {},
  }: Shown = {},
): WeddingsApi {
  const list = () => ok({ items, finished });
  const standing: FamilyStanding = {
    routes: {
      [DELIVERABLES]: list,
      [`${VENDOR}/finish`]: list,
      ...Object.fromEntries(
        items.flatMap((item): [string, Route][] => [
          [`${DELIVERABLES}/${item.id}`, list],
          [`${DELIVERABLES}/${item.id}/moves`, list],
        ]),
      ),
      [`${CONTRACTS}/suppliers`]: (init) =>
        ok(init?.method === "POST" ? WITH_FRAMES : { items: contracts }),
      [contractAt(WITH_FRAMES)]: () => ok(WITH_FRAMES),
      [BILLS]: () => ok(billsOf(bills)),
      ...routes,
    },
  };
  return optionsApi(me, [option], standing);
}
