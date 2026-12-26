import type {
  CheckException,
  FunctionChecks,
  MeResponse,
  ReadinessCheck,
  WeddingReadiness,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for the checks before a wedding's functions (D-401, D-402), with the API that answers for them. Tests
 * only; every name is made up. The wedding of `weddingFixture` is on 12 to 14 February 2027.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000060${suffix}`;

export const READINESS = `/projects-admin/weddings/${WEDDING_ID}/readiness`;
export const SANGEET_ID = id("0001");
export const HALDI_ID = id("0002");
export const KABIR_ID = id("0101");

/** Half past five in India, two hours before the Sangeet. */
export const DUE = "2027-02-13T12:00:00.000Z";
/** The team's day, a week before the Sangeet. */
export const THE_WEEK_BEFORE = "2027-02-06T06:30:00.000Z";

export const checkFixture = (overrides: Partial<ReadinessCheck> = {}): ReadinessCheck => ({
  id: id("0201"),
  title: "Sound check",
  isRequired: true,
  owner: { userId: PRIYA_ID, name: "Priya Manager" },
  dueAt: DUE,
  status: "pending",
  blockedReason: null,
  doneBy: null,
  doneAt: null,
  doneWith: null,
  exception: null,
  version: 3,
  ...overrides,
});

export const exceptionFixture = (overrides: Partial<CheckException> = {}): CheckException => ({
  status: "asked",
  reason: "The fire officer can’t come before the function",
  cover: "Six extinguishers and a fire marshal",
  until: "2027-02-13T16:00:00.000Z",
  askedBy: "Priya Manager",
  askedAt: "2027-02-06T05:00:00.000Z",
  answer: null,
  answeredBy: null,
  answeredAt: null,
  ...overrides,
});

export const SOUND = checkFixture();
export const PERMIT = checkFixture({
  id: id("0202"),
  title: "Fire permit",
  owner: { userId: null, name: "Hotel" },
  status: "blocked",
  blockedReason: "The officer comes on Monday",
});
export const FLOWERS = checkFixture({
  id: id("0203"),
  title: "Flowers at the gate",
  isRequired: false,
  owner: null,
  dueAt: null,
});
export const HEADCOUNT = checkFixture({
  id: id("0204"),
  title: "Headcount sent",
  status: "done",
  doneBy: "Kabir Hospitality",
  doneAt: "2027-02-05T08:30:00.000Z",
});

/** Neither has begun. */
const TO_COME = { wentLiveAt: null, endedAt: null } as const;

export const sangeet = (checks: readonly ReadinessCheck[] | null): FunctionChecks => ({
  function: {
    id: SANGEET_ID,
    name: "Sangeet",
    typeKey: "sangeet",
    functionDate: "2027-02-13",
    startTime: "19:30",
    venue: "Lakeside Lawn",
    ...TO_COME,
  },
  readiness: checks === null ? "not_started" : "blocked",
  checks: checks === null ? null : [...checks],
});
export const haldi = (checks: readonly ReadinessCheck[] | null): FunctionChecks => ({
  function: {
    id: HALDI_ID,
    name: "Haldi",
    typeKey: "haldi",
    functionDate: "2027-02-12",
    startTime: null,
    venue: null,
    ...TO_COME,
  },
  readiness: "not_started",
  checks: checks === null ? null : [...checks],
});

export const readinessFixture = (overrides: Partial<WeddingReadiness> = {}): WeddingReadiness => ({
  functions: [haldi(null), sangeet([SOUND, PERMIT, FLOWERS, HEADCOUNT])],
  people: [
    { id: PRIYA_ID, name: "Priya Manager" },
    { id: KABIR_ID, name: "Kabir Hospitality" },
  ],
  ...overrides,
});

export const dayMe = (role: MeResponse["roles"][number]): MeResponse =>
  weddingsMe([role], { ...ON_IT, features: ["weddings", "wedding_day"] });

/** The checks and every write on them, which answers with all of it. */
export function readinessApi(
  me: MeResponse,
  readiness: WeddingReadiness = readinessFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const all: Route = () => ok(readiness);
  const checks = readiness.functions.flatMap((entry) => entry.checks ?? []);
  const ofChecks = checks.flatMap(({ id: checkId }) => {
    const path = `${READINESS}/checks/${checkId}`;
    return [path, `${path}/status`, `${path}/exception`, `${path}/exception/answer`];
  });
  const ofFunctions = readiness.functions.map(
    ({ function: fn }) => `${READINESS}/functions/${fn.id}/checks`,
  );
  const paths = [READINESS, ...ofChecks, ...ofFunctions];
  return weddingsApi(me, { ...Object.fromEntries(paths.map((path) => [path, all])), ...routes });
}
