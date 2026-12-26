import type { FunctionOptions, MeResponse, ProgrammeItem, WeddingFunction } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { TODAY, WEDDING_ID } from "../weddings/weddings.test-utils";

/*
 * Test helpers for the function screens: the functions of the weddings' own wedding (12 to 14 February 2027),
 * the choices its form offers, a programme that runs past midnight, and the routes that answer for them.
 * Tests only.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000f${suffix}`;

export const FUNCTIONS = `/projects-admin/weddings/${WEDDING_ID}/functions`;

export const KINDS = {
  haldi: { id: id("0001"), key: "haldi", name: "Haldi" },
  sangeet: { id: id("0002"), key: "sangeet", name: "Sangeet" },
  ceremony: { id: id("0003"), key: "ceremony", name: "Wedding ceremony" },
  brunch: { id: id("0004"), key: "brunch", name: "Brunch" },
  other: { id: id("0005"), key: "other", name: "Something else" },
} as const;

export const BALLROOM_ID = id("0011");
export const LAWN_ID = id("0012");

export const OPTIONS: FunctionOptions = {
  types: Object.values(KINDS),
  hotels: [
    {
      id: id("0021"),
      name: "Raj Niwas Palace",
      venues: [{ id: BALLROOM_ID, name: "Darbar Hall", capacity: 300 }],
    },
  ],
  venues: [{ id: LAWN_ID, name: "Ghat Side Lawn", capacity: null }],
};

export function functionFixture(overrides: Partial<WeddingFunction> = {}): WeddingFunction {
  return {
    id: id("0031"),
    type: KINDS.sangeet,
    name: "Sangeet",
    functionDate: "2027-02-13",
    startTime: "19:30",
    endTime: "01:00",
    venueKind: "hotel_venue",
    venue: {
      id: BALLROOM_ID,
      name: "Darbar Hall",
      hotelName: "Raj Niwas Palace",
      capacity: 300,
    },
    guestEstimate: 236,
    theme: "A night at the palace",
    dressCode: null,
    status: "planned",
    cancelledAt: null,
    readinessStatus: "not_started",
    logisticsNotes: "The band loads in through the service gate.",
    internalNotes: null,
    updatedAt: "2026-11-01T06:30:00.000Z",
    ...overrides,
  };
}

export const SANGEET = functionFixture();
export const HALDI = functionFixture({
  id: id("0032"),
  type: KINDS.haldi,
  name: "Haldi",
  functionDate: "2027-02-12",
  startTime: "10:00",
  endTime: null,
  venueKind: "external_venue",
  venue: { id: LAWN_ID, name: "Ghat Side Lawn", hotelName: null, capacity: null },
  status: "confirmed",
});
/** Later the same day as the Sangeet's, with nothing settled. */
export const PHERAS = functionFixture({
  id: id("0033"),
  type: KINDS.ceremony,
  name: "Pheras",
  functionDate: "2027-02-14",
  startTime: null,
  endTime: null,
  venueKind: "tbd",
  venue: null,
  guestEstimate: null,
  theme: null,
});
export const BRUNCH = functionFixture({
  id: id("0034"),
  type: KINDS.brunch,
  name: "Farewell brunch",
  functionDate: "2027-02-14",
  startTime: "11:00",
  endTime: null,
  venueKind: "tbd",
  venue: null,
  guestEstimate: null,
  status: "cancelled",
  cancelledAt: "2026-11-03T06:30:00.000Z",
});
export const ALL = [HALDI, SANGEET, PHERAS, BRUNCH] as const;

export const ARRIVE: ProgrammeItem = {
  id: id("0041"),
  startTime: "19:30",
  endTime: "20:15",
  title: "Guests arrive",
  description: "On the lake side",
  clientVisible: true,
};
export const DANCE: ProgrammeItem = {
  id: id("0042"),
  startTime: "00:15",
  endTime: null,
  title: "The couple’s dance",
  description: null,
  clientVisible: false,
};

/** On the wedding's team without running it. */
export const ON_IT: Partial<MeResponse> = {
  memberships: [
    {
      projectId: WEDDING_ID,
      projectRole: "staff",
      clientSide: null,
      canViewFinance: false,
      canApprove: false,
      canReadIdentity: false,
    },
  ],
};

/** A route that forgets the record when it is deleted and answers with those left; `answer` otherwise. */
const removable =
  (kept: Map<string, unknown>, key: string, after: Route, answer: Route): Route =>
  (init) => {
    if (init?.method !== "DELETE") return answer(init);
    kept.delete(key);
    return after(init);
  };

/**
 * The functions' own routes over the wedding's. A confirmation, a cancellation and one taken off are
 * remembered, as the server would; any other write answers with what stood.
 */
export function functionRoutes(
  functions: readonly WeddingFunction[] = ALL,
  lines: readonly ProgrammeItem[] = [ARRIVE, DANCE],
): Readonly<Record<string, Route>> {
  const now = new Map(functions.map((fn) => [fn.id, fn]));
  const linesNow = new Map(lines.map((line) => [line.id, line]));
  const list = () => ok({ items: [...now.values()] });
  const programme = () => ok({ items: [...linesNow.values()] });
  const becomes = (fn: WeddingFunction) => {
    now.set(fn.id, fn);
    return ok(fn);
  };
  const routesOf = (fn: WeddingFunction): [string, Route][] => {
    const own = `${FUNCTIONS}/${fn.id}`;
    const read = () => ok(now.get(fn.id));
    return [
      [own, removable(now, fn.id, list, read)],
      [`${own}/look`, read],
      [`${own}/logistics`, read],
      [`${own}/confirm`, () => becomes({ ...fn, status: "confirmed" })],
      [`${own}/cancel`, () => becomes({ ...fn, status: "cancelled", cancelledAt: TODAY })],
      [`${own}/programme`, programme],
      ...lines.map((line): [string, Route] => [
        `${own}/programme/${line.id}`,
        removable(linesNow, line.id, programme, programme),
      ]),
    ];
  };
  return {
    [FUNCTIONS]: (init) =>
      init?.method === "POST" ? ok(functionFixture({ id: id("0035") })) : list(),
    [`${FUNCTIONS}/options`]: () => ok(OPTIONS),
    ...Object.fromEntries(functions.flatMap(routesOf)),
  };
}
