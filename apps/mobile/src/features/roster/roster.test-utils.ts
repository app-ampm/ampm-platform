import type { MeResponse, Shift, WeddingRoster } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { haldi, KABIR_ID, sangeet } from "../wedding-readiness/readiness.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for a wedding's roster (D-409), with the API that answers for it. Tests only; every name is made up. The
 * Haldi is on 12 February 2027 and the Sangeet on the 13th.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000090${suffix}`;

export const ROSTER = `/projects-admin/weddings/${WEDDING_ID}/roster`;
export const PRIYA = { id: PRIYA_ID, name: "Priya Manager" };
export const KABIR = { id: KABIR_ID, name: "Kabir Hospitality" };
export const NISHA = { id: id("0301"), name: "Nisha Pillai" };
export const SANGEET = sangeet(null).function;
export const HALDI = haldi(null).function;

export const shiftFixture = (overrides: Partial<Shift> = {}): Shift => ({
  id: id("0101"),
  person: PRIYA,
  functionId: SANGEET.id,
  role: "function_lead",
  // 16:00 to 01:00 in India.
  startsAt: "2027-02-13T10:30:00.000Z",
  endsAt: "2027-02-13T19:30:00.000Z",
  notes: null,
  status: "confirmed",
  isToTell: false,
  onDutyAt: null,
  offDutyAt: null,
  version: 2,
  ...overrides,
});
export const EVENING = shiftFixture();
/** 07:00 to 14:00 on the same day, at the Haldi. */
export const MORNING = shiftFixture({
  id: id("0102"),
  functionId: HALDI.id,
  startsAt: "2027-02-13T01:30:00.000Z",
  endsAt: "2027-02-13T08:30:00.000Z",
});
/** Kabir at the desk, 09:00 to 17:00 on the Sangeet's day, which he does not know yet. */
export const DESK = shiftFixture({
  id: id("0103"),
  person: KABIR,
  functionId: null,
  role: "hospitality_desk",
  startsAt: "2027-02-13T03:30:00.000Z",
  endsAt: "2027-02-13T11:30:00.000Z",
  notes: "Room keys",
  status: "planned",
  isToTell: true,
  version: 1,
});

export const rosterFixture = (overrides: Partial<WeddingRoster> = {}): WeddingRoster => ({
  functions: [HALDI, SANGEET],
  shifts: [MORNING, DESK, EVENING],
  people: [PRIYA, KABIR, NISHA],
  elsewhere: [],
  longestDayHours: 12,
  ...overrides,
});

/** The roster and every write on it, which answers with all of it. */
export function rosterApi(
  me: MeResponse,
  data: WeddingRoster = rosterFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const all: Route = () => ok(data);
  const paths = [
    ROSTER,
    `${ROSTER}/shifts`,
    `${ROSTER}/sendings`,
    ...data.shifts.flatMap((shift) => {
      const path = `${ROSTER}/shifts/${shift.id}`;
      return [path, `${path}/status`];
    }),
  ];
  return weddingsApi(me, { ...Object.fromEntries(paths.map((path) => [path, all])), ...routes });
}
