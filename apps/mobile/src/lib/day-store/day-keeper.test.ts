import { errors, type AppError, type KeptWeddings, type MeResponse } from "@ampm/core";
import { keptOwnPath, keptPath } from "@ampm/api-client";

import { FAMILY_ME, KEPT_OWN } from "@/features/day-phone/family.test-utils";
import { OWN_WEDDING } from "@/features/own-weddings/own-weddings.fixtures";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";
import { SANGEET } from "@/features/wedding-functions/wedding-functions.test-utils";
import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";

import { DayKeeper } from "./day-keeper";
import type { DayFile } from "./day-file.types";
import { testFile, type TestFile } from "./day-store.test-utils";

/* D-412: what the phone keeps, for whom and for how long. */

const OTHER_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000c9";
const TASK_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000d1";
const START = new Date("2027-02-10T06:00:00.000Z").getTime();
const HOUR = 60 * 60_000;
const ME = dayMe("PM");
const MY_ID = ME.principal.userId;
const RECORD = keptPath(WEDDING_ID, "");
const INCIDENTS = keptPath(WEDDING_ID, "/incidents");
const LIST = "/projects-admin/weddings?view=coming_up&limit=50";

const named = (...ids: string[]): KeptWeddings => ({
  closesAfterHours: 72,
  signInEndsAt: null,
  weddings: ids.map((id) => ({
    wedding: weddingSummaryFixture({ id }),
    ...{ from: "2027-02-05", until: "2027-02-16" },
  })),
});

let at = START;
let file: TestFile;
let keeper: DayKeeper;
const onTrouble = jest.fn();
let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
const keeperOf = (on: DayFile) =>
  new DayKeeper({ file: on, random, now: () => new Date(at), onTrouble });
/** The app as it is when it is opened again: the same file, and nothing remembered. */
const reopen = () => (keeper = keeperOf(file));

const hear = async (path: string, data: unknown) => (await keeper.open(path))?.answered(data);
const refuse = async (path: string, error: AppError) => (await keeper.open(path))?.refused(error);
const kept = async (path: string) => (await keeper.open(path))?.last?.data;
const signIn = async (me: MeResponse = ME, ...ids: string[]) => {
  await hear("/me", me);
  await keeper.learn(me.principal.userId, named(...ids));
};

beforeEach(() => {
  at = START;
  file = testFile();
  onTrouble.mockClear();
  reopen();
});
afterEach(() => expect(onTrouble).not.toHaveBeenCalled());

describe("what a phone keeps", () => {
  it("is also when its owner has to sign in again, said to the pages once it is known (D-415)", async () => {
    await hear("/me", ME);
    expect((await keeper.standing())?.signInEndsAt).toBeNull();
    const told = jest.fn();
    keeper.subscribe(told);
    const signInEndsAt = "2027-02-12T13:30:00.000Z";
    await keeper.learn(MY_ID, { ...named(WEDDING_ID), signInEndsAt });
    await keeper.learn(MY_ID, { ...named(WEDDING_ID), signInEndsAt });
    expect(told.mock.calls).toEqual([[{ kind: "changes" }]]);
    reopen();
    expect((await keeper.standing())?.signInEndsAt).toBe(signInEndsAt);
  });

  it("is what AMPM answered about the weddings it named, still there when the app is opened again", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(INCIDENTS, { incidents: [] });
    reopen();
    expect(await kept(INCIDENTS)).toEqual({ incidents: [] });
    expect(await kept("/me")).toEqual(ME);
  });

  it("is nothing of a wedding AMPM didn't name, nor of any address outside the day", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(keptPath(OTHER_ID, "/incidents"), { secret: "other" });
    expect(await keeper.open(`${RECORD}/budget`)).toBeNull();
    expect(await keeper.open("/leads")).toBeNull();
    expect(file.text()).not.toContain("other");
  });

  it("is nothing at all for a client AMPM plans no wedding for, or while the wedding day is switched off", async () => {
    const client = { ...ME, principal: { ...ME.principal, type: "client" as const } };
    await signIn(client, WEDDING_ID);
    await signIn({ ...ME, features: ["weddings"] }, WEDDING_ID);
    expect(await kept("/me")).toBeUndefined();
    expect(file.state).toMatchObject({ hasFile: false, made: 0 });
  });

  it("is a family's own wedding on theirs, until AMPM says that it isn't theirs any more (D-417)", async () => {
    const [record, files] = [
      keptOwnPath(OWN_WEDDING.id, ""),
      keptOwnPath(OWN_WEDDING.id, "/files"),
    ];
    await hear("/me", FAMILY_ME);
    const { weddings: own, ...rest } = KEPT_OWN;
    await keeper.learn(FAMILY_ME.principal.userId, { ...rest, weddings: [], own });
    await hear(files, { items: [] });
    reopen();
    expect(await kept(files)).toEqual({ items: [] });
    expect(await kept("/projects/weddings")).toEqual({ items: [OWN_WEDDING] });
    expect((await keeper.standing())?.opens).toBe(1);
    await refuse(record, errors.notFound());
    expect(await kept(files)).toBeUndefined();
    expect((await keeper.standing())?.opens).toBe(0);
  });

  it("lets go of a wedding AMPM no longer names, and of what it refuses", async () => {
    await signIn(ME, WEDDING_ID, OTHER_ID);
    await hear(INCIDENTS, { incidents: [] });
    await hear(keptPath(OTHER_ID, "/roster"), { shifts: [] });
    await refuse(keptPath(OTHER_ID, "/roster"), errors.forbidden());
    expect(await kept(keptPath(OTHER_ID, "/roster"))).toBeUndefined();
    await keeper.learn(MY_ID, named(OTHER_ID));
    expect(await kept(INCIDENTS)).toBeUndefined();
  });

  it("lets go of a part that is no longer its owner's, and tells of a wedding that is gone", async () => {
    await signIn(ME, WEDDING_ID, OTHER_ID);
    const travel = keptPath(WEDDING_ID, "/travel");
    await hear(INCIDENTS, { incidents: [] });
    await hear(travel, { journeys: [] });
    await hear(`${travel}/arrivals?date=2027-02-12`, { homes: [] });
    await keeper.keepOnlyParts(WEDDING_ID, [RECORD, travel, `${travel}/arrivals*`]);
    expect(await kept(INCIDENTS)).toBeUndefined();
    expect(await kept(`${travel}/arrivals?date=2027-02-12`)).toEqual({ homes: [] });
    await keeper.keepOnlyParts(WEDDING_ID, [RECORD]);
    expect(file.text()).not.toContain("arrivals");
    const told = jest.fn();
    keeper.subscribe(told);
    await refuse(RECORD, errors.forbidden());
    await refuse(RECORD, errors.forbidden());
    expect(await kept(RECORD)).toBeUndefined();
    expect(told.mock.calls).toEqual([[{ kind: "gone", projectId: WEDDING_ID }]]);
  });

  it("lets go of all of a wedding whose own record is refused", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(INCIDENTS, { incidents: [] });
    await refuse(RECORD, errors.notFound());
    reopen();
    expect(await kept(INCIDENTS)).toBeUndefined();
    expect(file.text()).not.toContain("incidents");
  });

  it("keeps what it has when AMPM only failed", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(INCIDENTS, { incidents: [] });
    await refuse(INCIDENTS, errors.internal());
    expect(await kept(INCIDENTS)).toEqual({ incidents: [] });
  });
});

describe("whose it is", () => {
  it("goes, file and key, when somebody signs out, with whatever was still on its way", async () => {
    await signIn(ME, WEDDING_ID);
    const late = await keeper.open(INCIDENTS);
    const gone = keeper.forget();
    late?.answered({ incidents: ["late"] });
    await gone;
    expect(await kept("/me")).toBeUndefined();
    expect(file.state.hasFile).toBe(false);
  });

  it("goes when AMPM says nobody is signed in any more", async () => {
    await signIn(ME, WEDDING_ID);
    await refuse(INCIDENTS, errors.unauthenticated());
    expect(await kept(INCIDENTS)).toBeUndefined();
    expect(file.state.hasFile).toBe(false);
  });

  it("is never shown to the next person, even if the first never signed out", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(INCIDENTS, { incidents: [] });
    reopen();
    const next = { ...ME, principal: { ...ME.principal, userId: OTHER_ID, name: "Kabir" } };
    await hear("/me", next);
    expect(await kept(INCIDENTS)).toBeUndefined();
    await keeper.learn(MY_ID, named(WEDDING_ID));
    expect(await kept(LIST)).toEqual({ items: [], nextCursor: null });
  });
});

describe("a wipe", () => {
  it("is tried again before anything is read, where the file wouldn't go", async () => {
    await signIn(ME, WEDDING_ID);
    file.state.isStuck = true;
    await keeper.forget();
    expect(await kept("/me")).toBeUndefined();
    expect(onTrouble).toHaveBeenCalled();
    onTrouble.mockClear();
    file.state.isStuck = false;
    await signIn(ME, WEDDING_ID);
    expect(file.state).toMatchObject({ hasFile: true, made: 2 });
  });

  it("comes by itself once the time is over, and the pages are told once", async () => {
    await signIn(ME, WEDDING_ID);
    const told = jest.fn();
    keeper.subscribe(told);
    await keeper.look();
    expect(told).not.toHaveBeenCalled();
    at = START + 73 * HOUR;
    await keeper.look();
    await keeper.look();
    expect(told.mock.calls).toEqual([[{ kind: "gone", projectId: null }]]);
    expect(file.state.hasFile).toBe(false);
  });
});

describe("how long it can be read", () => {
  it("goes once the phone has heard nothing from AMPM for as long as AMPM allows", async () => {
    await signIn(ME, WEDDING_ID);
    at = START + 72 * HOUR;
    expect(await kept("/me")).toEqual(ME);
    at += 1;
    expect(await kept("/me")).toBeUndefined();
    expect(file.state.hasFile).toBe(false);
  });

  it("starts again each time AMPM answers", async () => {
    await signIn(ME, WEDDING_ID);
    at = START + 70 * HOUR;
    await hear("/me", ME);
    at += 70 * HOUR;
    reopen();
    expect(await kept("/me")).toEqual(ME);
  });

  it("can't be stretched by turning the phone's clock back", async () => {
    await signIn(ME, WEDDING_ID);
    at = START + 10 * HOUR;
    expect(await kept("/me")).toEqual(ME);
    at = START;
    reopen();
    expect(await kept("/me")).toBeUndefined();
    at = START + 10 * HOUR;
    expect(await kept("/me")).toEqual(ME);
  });

  it("ends with the wedding's own days, whether AMPM can say so or not", async () => {
    at = new Date("2027-02-15T06:00:00.000Z").getTime();
    await signIn(ME, WEDDING_ID);
    await hear(INCIDENTS, { incidents: [] });
    at += 48 * HOUR;
    expect(await kept(INCIDENTS)).toBeUndefined();
    expect(await kept(LIST)).toEqual({ items: [], nextCursor: null });
  });
});

describe("the lists it puts together", () => {
  const task = {
    ...{ id: TASK_ID, title: "Ring the caterer", status: "not_started", priority: "normal" },
    ...{ dueDate: null, dueTime: null, owner: { id: MY_ID, name: "Priya" }, function: null },
    ...{ isUnattended: false, createdById: null, createdBy: null, description: null, steps: [] },
    ...{ waitingFor: 0, blockedReason: null, closedAt: null, looksAgainAt: null, files: [] },
    ...{ createdAt: "2027-02-01T06:00:00.000Z", links: null },
    wedding: { id: WEDDING_ID, name: "Rhea & Aarav" },
  };
  const MINE = "/tasks?who=mine&limit=100";

  it("are the weddings kept and the person's own tasks at them", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(`/tasks/${TASK_ID}`, task);
    expect(await kept(LIST)).toMatchObject({ items: [{ id: WEDDING_ID }], nextCursor: null });
    expect(await kept(MINE)).toMatchObject({ items: [{ id: TASK_ID }] });
    await keeper.keepOnlyTasks(WEDDING_ID, []);
    expect(await kept(MINE)).toMatchObject({ items: [] });
  });

  it("reads one function from the list of them, and keeps none by itself", async () => {
    await signIn(ME, WEDDING_ID);
    const functions = keptPath(WEDDING_ID, "/functions");
    await hear(functions, { items: [SANGEET] });
    await hear(`${functions}/${SANGEET.id}`, { ...SANGEET, name: "Read by itself" });
    expect(await kept(`${functions}/${SANGEET.id}`)).toMatchObject({ name: SANGEET.name });
    expect(await kept(`${functions}/${OTHER_ID}`)).toBeUndefined();
    expect(file.text()).not.toContain("Read by itself");
    const programme = `${functions}/${SANGEET.id}/programme`;
    await hear(programme, { items: [] });
    expect(await kept(programme)).toEqual({ items: [] });
  });

  it("never take the place of the whole list the page already has", async () => {
    await signIn(ME, WEDDING_ID);
    await hear(LIST, { items: [], nextCursor: null });
    expect(await kept(LIST)).toBeUndefined();
    reopen();
    expect(await kept(LIST)).toMatchObject({ items: [{ id: WEDDING_ID }] });
  });
});

it("goes on without the file when it can't be read, and tells of it", async () => {
  const broken = { ...file, open: () => Promise.reject(new Error("disk full")) };
  keeper = keeperOf(broken);
  await hear("/me", ME);
  expect(await kept("/me")).toBeUndefined();
  expect(onTrouble).toHaveBeenCalled();
  onTrouble.mockClear();
});
