import { errors, type MeResponse } from "@ampm/core";
import type { ApiClient } from "@ampm/api-client";

import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";

import { pullWeddings } from "./pull-weddings";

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
