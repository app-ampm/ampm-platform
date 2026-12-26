import { errors, type MeResponse } from "@ampm/core";
import type { ApiClient } from "@ampm/api-client";

import { SANGEET } from "@/features/wedding-functions/wedding-functions.test-utils";
import { travelFixture } from "@/features/travel/travel.test-utils";
import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";

import { pullWeddings } from "./pull-weddings";

const OFF_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000f1";
const NOW = new Date("2027-02-12T06:00:00.000Z");
const OF = `/projects-admin/weddings/${WEDDING_ID}`;
const MINE = `/tasks?who=mine&projectId=${WEDDING_ID}&state=open&limit=50`;
const KEPT = {
  closesAfterHours: 72,
  weddings: [{ wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" }],
};

const learn = jest.fn(async () => undefined);
const keepOnlyTasks = jest.fn(async () => undefined);
const keepOnlyParts = jest.fn(async () => undefined);
const answers: Record<string, unknown> = {};
const request = jest.fn(async (path: string): Promise<unknown> => {
  const answer = path in answers ? answers[path] : {};
  if (answer instanceof Error) throw answer;
  return answer;
});
const asked = () => request.mock.calls.map(([path]) => path);
const pull = (me: MeResponse, signal = new AbortController().signal) => {
  const api = { request } as unknown as ApiClient;
  return pullWeddings({
    api,
    keeper: { learn, keepOnlyParts, keepOnlyTasks },
    me,
    signal,
    now: NOW,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const path of Object.keys(answers)) delete answers[path];
  answers["/day-phone/weddings"] = KEPT;
});

it("learns which weddings first, then asks for all their day is run by, and nothing else", async () => {
  await pull(dayMe("PM"));
  expect(learn).toHaveBeenCalledWith(dayMe("PM").principal.userId, KEPT);
  const parts = ["", "/functions", "/readiness", "/run-of-show", "/incidents", "/roster"];
  expect(asked()).toEqual([
    "/day-phone/weddings",
    ...parts.map((part) => `${OF}${part}`),
    `${OF}/production`,
    MINE,
  ]);
});

it("asks for what happens at each function, and for the days that people still come on", async () => {
  answers[`${OF}/functions`] = {
    items: [SANGEET, { ...SANGEET, id: OFF_ID, status: "cancelled" }],
  };
  answers[`${OF}/travel`] = travelFixture();
  await pull({ ...dayMe("PM"), features: ["weddings", "guests", "wedding_day"] });
  expect(asked().filter((path) => path.includes("/functions/"))).toEqual([
    `${OF}/functions/${SANGEET.id}/programme`,
  ]);
  expect(asked().filter((path) => path.includes("arrivals"))).toEqual([
    `${OF}/travel/arrivals?date=2027-02-12`,
  ]);
  expect(keepOnlyParts).toHaveBeenCalledWith(
    WEDDING_ID,
    expect.arrayContaining([`${OF}/functions/*/programme`, `${OF}/travel/arrivals*`]),
  );
});

it("lets go of every wedding only where AMPM itself says that none is theirs", async () => {
  const none = expect.objectContaining({ weddings: [] });
  const page = errors.validation([], "Something went wrong on our side. Try again in a minute.");
  for (const failure of [page, errors.internal(), errors.network(), errors.unauthenticated()]) {
    answers["/day-phone/weddings"] = failure;
    await pull(dayMe("PM"));
  }
  expect(learn).not.toHaveBeenCalled();
  answers["/day-phone/weddings"] = errors.notFound();
  await pull(dayMe("PM"));
  expect(learn).toHaveBeenCalledWith(expect.any(String), none);
});

it("goes on past what a role is refused, and stops when the signal goes", async () => {
  answers[`${OF}/functions`] = errors.forbidden();
  answers[`${OF}/incidents`] = errors.network();
  await pull(dayMe("PM"));
  expect(asked().at(-1)).toBe(`${OF}/incidents`);
});

it("asks for nothing for somebody whose phone keeps nothing", async () => {
  await pull({ ...dayMe("PM"), features: ["weddings"] });
  expect(request).not.toHaveBeenCalled();
});
