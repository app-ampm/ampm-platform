import { errors, weddingIncidents, type MeResponse, type NewPhoneChange } from "@ampm/core";
import { keptPath } from "@ampm/api-client";

import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";

import { DayKeeper } from "./day-keeper";
import { testFile, type TestFile } from "./day-store.test-utils";

/* D-413: what somebody did without a signal is kept in order until AMPM has decided it, for them alone. */

const OTHER_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000c9";
const TASK_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000d1";
const ME = dayMe("PM");
const INCIDENTS = keptPath(WEDDING_ID, "/incidents");
const NONE = { people: [], functions: [], incidents: [], seniors: [] };
const NAMED = {
  closesAfterHours: 72,
  weddings: [{ wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" }],
};

let at: number;
let file: TestFile;
let keeper: DayKeeper;
const onTrouble = jest.fn();
let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
const reopen = () => (keeper = new DayKeeper({ file, random, now: () => new Date(at), onTrouble }));

const hear = async (path: string, data: unknown) => (await keeper.open(path))?.answered(data);
const kept = async (path: string) => (await keeper.open(path))?.last?.data;
const signIn = async (me: MeResponse = ME) => {
  await hear("/me", me);
  await keeper.learn(me.principal.userId, NAMED);
};
const waiting = async () => (await keeper.waiting())?.changes.map(({ kind }) => kind);

const report = (title: string, projectId = WEDDING_ID): NewPhoneChange => ({
  ...{ kind: "incident_report", projectId },
  body: {
    ...{ functionId: null, category: "venue", severity: "high" },
    ...{ title, description: null, holder: null },
  },
});

beforeEach(async () => {
  at = new Date("2027-02-10T06:00:00.000Z").getTime();
  file = testFile();
  onTrouble.mockClear();
  reopen();
  await signIn();
});
afterEach(() => expect(onTrouble).not.toHaveBeenCalled());

describe("a change made on the phone", () => {
  it("gets an id and the time, shows on what is read, and outlives the app", async () => {
    await hear(INCIDENTS, NONE);
    const put = await keeper.put(report("The lights went out"));
    expect(put?.change.happenedAt).toBe("2027-02-10T06:00:00.000Z");
    expect(put?.by).toEqual({ id: ME.principal.userId, name: ME.principal.name });
    reopen();
    const shown = weddingIncidents.parse(await kept(INCIDENTS));
    expect(shown.incidents).toMatchObject([{ id: put?.change.id, title: "The lights went out" }]);
    // What AMPM answers now doesn't know of it either, and is kept as AMPM said it.
    expect(await hear(INCIDENTS, NONE)).toMatchObject({ incidents: [{ id: put?.change.id }] });
    await keeper.decided([
      { id: put?.change.id ?? "", outcome: "applied", message: null, isTold: false },
    ]);
    expect(await kept(INCIDENTS)).toEqual(NONE);
    expect(file.text()).not.toContain("The lights");
  });

  it("is sent the ordinary way for a wedding the phone doesn't keep, or once its time is over", async () => {
    expect(await keeper.put(report("Elsewhere", OTHER_ID))).toBeNull();
    at += 73 * 60 * 60_000;
    expect(await keeper.put(report("Too late"))).toBeNull();
  });

  it("waits in the order it was made, and stays with AMPM's words when nobody was there to hear them", async () => {
    const tell = jest.fn();
    keeper.subscribe(tell);
    const first = await keeper.put(report("One"));
    const second = await keeper.put(report("Two"));
    await keeper.put(report("Three"));
    expect(tell).toHaveBeenCalledTimes(3);
    const refusal = { outcome: "refused", message: "You are no longer on it" } as const;
    await keeper.decided([
      { id: first?.change.id ?? "", ...refusal, isTold: true },
      { id: second?.change.id ?? "", ...refusal, isTold: false },
    ]);
    expect((await keeper.waiting())?.changes).toMatchObject([{ body: { title: "Three" } }]);
    expect(file.text()).not.toContain("One");
    expect(file.text()).toContain("You are no longer on it");
  });
});

it("a finished task is not among the open ones any more", async () => {
  const task = {
    ...{ id: TASK_ID, title: "Ring the caterer", status: "not_started", priority: "normal" },
    ...{ dueDate: null, dueTime: null, owner: { id: ME.principal.userId, name: "Priya" } },
    ...{ isUnattended: false, createdById: null, createdBy: null, description: null, steps: [] },
    ...{ waitingFor: 0, blockedReason: null, closedAt: null, looksAgainAt: null, files: [] },
    ...{ createdAt: "2027-02-01T06:00:00.000Z", links: null, function: null },
    wedding: { id: WEDDING_ID, name: "Rhea & Aarav" },
  };
  await hear(`/tasks/${TASK_ID}`, task);
  const done = { status: "completed" } as const;
  await keeper.put({
    ...{ kind: "task_move", projectId: WEDDING_ID, recordId: TASK_ID, seen: "not_started" },
    body: done,
  });
  expect(await kept("/tasks?who=mine&limit=100")).toMatchObject({ items: [] });
  expect(await kept("/tasks?who=mine&state=closed")).toMatchObject({ items: [done] });
  expect(await kept(`/tasks/${TASK_ID}`)).toMatchObject(done);
});

describe("what waits when a session ends", () => {
  it("stays for its owner, while everything AMPM answered goes", async () => {
    await hear(INCIDENTS, { ...NONE, people: [{ id: OTHER_ID, name: "Kabir", phone: null }] });
    await keeper.put(report("The lights went out"));
    (await keeper.open(INCIDENTS))?.refused(errors.unauthenticated());
    expect(await keeper.waiting()).toBeNull();
    expect(await kept(INCIDENTS)).toBeUndefined();
    expect(file.text()).not.toContain("Kabir");
    reopen();
    expect(await waiting()).toBeUndefined();
    const tell = jest.fn();
    keeper.subscribe(tell);
    await hear("/me", ME);
    expect(tell).toHaveBeenCalledWith({ kind: "changes" });
    expect(await waiting()).toEqual(["incident_report"]);
  });

  it("goes when they sign out, and when somebody else signs in", async () => {
    await keeper.put(report("The lights went out"));
    await keeper.signedOut();
    const next = { ...ME, principal: { ...ME.principal, userId: OTHER_ID, name: "Kabir" } };
    await hear("/me", next);
    expect(await waiting()).toEqual([]);
    expect(file.text()).not.toContain("The lights");
    await keeper.learn(OTHER_ID, NAMED);
    await keeper.put(report("The generator stopped"));
    await keeper.forget();
    expect(file.state.hasFile).toBe(false);
  });
});
