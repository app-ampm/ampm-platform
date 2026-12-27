import type { Cue, CueCreateInput, FunctionRunOfShow } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const EVENING = `${YEAR}-11-21T14:00:00.000Z`; // 19:30 in India
const LATER = `${YEAR}-11-21T15:00:00.000Z`;
const PAGE = "/run-of-show";

/** What happens when at a function, as it is written and sent to the crew (TW-73, D-407). */
describe("The run of show (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let creative: Login;
  let vendors: Login;
  let id: string;
  let functionId: string;

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Cues");
    hospitality = await day.suite.staff("hl", "hospitality");
    creative = await day.suite.staff("cd", "creative");
    vendors = await day.suite.staff("vc", "vendor_coordinator");
    ({ projectId: id, functionId } = await day.dayWedding(
      "E2E-Cues Asha",
      hospitality,
      creative,
      vendors,
    ));
  });
  afterAll(async () => day.suite.close());

  const read = async (projectId = id, subject = PM): Promise<FunctionRunOfShow> => {
    const res = await day.on(subject, "get", projectId, PAGE);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.functions[0];
  };
  const cueOf = (extra: Partial<CueCreateInput> = {}): CueCreateInput => ({
    functionId,
    title: "Doors open",
    startsAt: EVENING,
    endsAt: null,
    notes: null,
    caller: null,
    vendorOptionId: null,
    ...extra,
  });
  const sheet = async (projectId = id) => (await read(projectId)).cues ?? [];
  const add = async (extra: Partial<CueCreateInput> = {}, projectId = id): Promise<Cue> => {
    const known = (await sheet(projectId)).map((cue) => cue.id);
    const res = await day.on(PM, "post", projectId, `${PAGE}/cues`, cueOf(extra));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const made = (await sheet(projectId)).find((cue) => !known.includes(cue.id));
    if (!made) throw new Error("no cue was added");
    return made;
  };
  const send = (projectId: string, on: string, who = PM) =>
    day.on(who, "post", projectId, `${PAGE}/functions/${on}/versions`, {});

  describe("the sheet", () => {
    it("keeps the order of the clock, with who calls a moment and for which vendor", async () => {
      const dj = await day.vendorOn(id, "Bass Theory");
      const userId = await day.suite.userId(creative.subject);
      const last = await add({ title: "Last song", startsAt: LATER, caller: { name: "DJ booth" } });
      const doors = await add({ caller: { userId }, vendorOptionId: dj, endsAt: LATER });
      expect((await sheet()).map(({ title }) => title)).toEqual(["Doors open", "Last song"]);
      expect(doors).toMatchObject({
        status: "pending",
        caller: { userId, name: expect.any(String) },
        vendor: { optionId: dj, name: "E2E-Cues Bass Theory" },
        version: 1,
      });
      expect(last.caller).toEqual({ userId: null, name: "DJ booth" });
    });

    it("changes only what is sent, and writes down what it was", async () => {
      const cue = await add({ title: "Dinner", notes: "Two counters" });
      const path = `${PAGE}/cues/${cue.id}`;
      const res = await day.on(hospitality.subject, "patch", id, path, { title: "Dinner opens" });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const now = (await sheet()).find((row) => row.id === cue.id);
      expect(now).toMatchObject({ title: "Dinner opens", notes: "Two counters", version: 2 });
      expect((await auditsOf(day.suite, cue.id)).at(-1)).toMatchObject({
        beforeJson: { title: "Dinner" },
        afterJson: { title: "Dinner opens" },
      });
      expect((await day.on(PM, "delete", id, path)).status).toBe(200);
      expect((await day.on(PM, "patch", id, path, { title: "Gone" })).status).toBe(404);
    });

    it("refuses an end before the start, a vendor nobody chose and a caller not on the wedding", async () => {
      const offered = await day.vendorOn(id, "Not chosen", "option");
      const refused = async (extra: Partial<CueCreateInput>) =>
        faultsOf(await day.on(PM, "post", id, `${PAGE}/cues`, cueOf(extra)));
      expect(await refused({ startsAt: LATER, endsAt: EVENING })).toEqual({
        endsAt: "It ends before it starts",
      });
      expect(await refused({ vendorOptionId: offered })).toHaveProperty("vendorOptionId");
      const stranger = await day.suite.userId("local:ht");
      expect(await refused({ caller: { userId: stranger } })).toHaveProperty("caller");
      const elsewhere = await day.dayWedding("E2E-Cues Elsewhere");
      const crossed = cueOf({ functionId: elsewhere.functionId });
      expect((await day.on(PM, "post", id, `${PAGE}/cues`, crossed)).status).toBe(404);
    });
  });

  it("takes the lines of the programme once, each at its moment of the evening", async () => {
    const wedding = await day.dayWedding("E2E-Cues Programme");
    const lines = `/functions/${wedding.functionId}/programme`;
    const line = (startTime: string, endTime: string | null, title: string) =>
      day.on(PM, "post", wedding.projectId, lines, {
        startTime,
        endTime,
        title,
        description: null,
        clientVisible: true,
      });
    expect((await line("00:15", "01:00", "Last songs")).status).toBe(201);
    expect((await line("19:30", "20:15", "Guests arrive")).status).toBe(201);
    expect((await read(wedding.projectId)).programmeLeft).toBe(2);
    const take = () =>
      day.on(
        PM,
        "post",
        wedding.projectId,
        `${PAGE}/functions/${wedding.functionId}/from-programme`,
        {},
      );
    expect((await take()).status).toBe(201);
    expect((await take()).status).toBe(201);
    const { cues, programmeLeft } = await read(wedding.projectId);
    expect(programmeLeft).toBe(0);
    expect(cues?.map(({ title, startsAt, endsAt }) => [title, startsAt, endsAt])).toEqual([
      ["Guests arrive", EVENING, `${YEAR}-11-21T14:45:00.000Z`],
      ["Last songs", `${YEAR}-11-21T18:45:00.000Z`, `${YEAR}-11-21T19:30:00.000Z`],
    ]);
  });

  it("moves what is still to come, from one moment on or all of it", async () => {
    const wedding = await day.dayWedding("E2E-Cues Late");
    const on = { functionId: wedding.functionId };
    const doors = await add(on, wedding.projectId);
    const dinner = await add(
      { ...on, title: "Dinner", startsAt: LATER, endsAt: `${YEAR}-11-21T16:00:00.000Z` },
      wedding.projectId,
    );
    const path = `${PAGE}/functions/${wedding.functionId}/shift`;
    const shift = (body: object) => day.on(PM, "post", wedding.projectId, path, body);
    const starts = async () => (await sheet(wedding.projectId)).map(({ startsAt }) => startsAt);

    expect((await shift({ minutes: 5, fromCueId: dinner.id })).status).toBe(201);
    expect(await starts()).toEqual([EVENING, `${YEAR}-11-21T15:05:00.000Z`]);
    const done = { status: "done", version: doors.version };
    await day.on(PM, "put", wedding.projectId, `${PAGE}/cues/${doors.id}/status`, done);
    expect((await shift({ minutes: -15 })).status).toBe(201);
    expect(await starts()).toEqual([EVENING, `${YEAR}-11-21T14:50:00.000Z`]);
    expect((await sheet(wedding.projectId))[1]?.endsAt).toBe(`${YEAR}-11-21T15:50:00.000Z`);
    // Held to when the moment began on the screen: a second press of the same minutes is refused (D-420).
    const late = { minutes: 5, fromCueId: dinner.id, seen: "2020-01-01T00:00:00.000Z" };
    expect((await shift(late)).status).toBe(409);
    expect((await shift({ minutes: 0 })).status).toBe(400);
    expect((await shift({ minutes: 5, fromCueId: NOBODY })).status).toBe(404);
  });

  describe("sent to the crew", () => {
    it("keeps each version as it was, tells the crew, and is not sent twice", async () => {
      const wedding = await day.dayWedding("E2E-Cues Sent", creative);
      const { projectId } = wedding;
      expect(messageOf(await send(projectId, wedding.functionId))).toMatch(/nothing on it/);
      const doors = await add({ functionId: wedding.functionId }, projectId);
      const sent = await send(projectId, wedding.functionId);
      expect(sent.status, JSON.stringify(sent.body)).toBe(201);
      expect(messageOf(await send(projectId, wedding.functionId))).toMatch(/version 1/);

      const path = `${PAGE}/cues/${doors.id}`;
      await day.on(PM, "patch", projectId, path, { startsAt: LATER });
      expect(await read(projectId)).toMatchObject({
        cues: [{ startsAt: LATER }],
        sent: { version: 1, cues: [{ startsAt: EVENING }] },
      });
      // Creative holds what was sent, and no sheet of what is still being written.
      expect(await read(projectId, creative.subject)).toMatchObject({
        cues: null,
        sent: { version: 1, cues: [{ startsAt: EVENING }] },
        programmeLeft: 0,
      });
      expect((await send(projectId, wedding.functionId)).status).toBe(201);
      expect((await read(projectId, creative.subject)).sent?.version).toBe(2);

      const notices = await day.suite.prisma.notification.findMany({
        where: { entityId: projectId, templateKey: "run_of_show.sent", channel: "in_app" },
        select: { recipientId: true },
      });
      const told = new Set(notices.map(({ recipientId }) => recipientId));
      expect(told).toContain(await day.suite.userId(creative.subject));
      expect(told).not.toContain(await day.suite.userId(PM));
    });

    it("gives everybody the live sheet once the function has begun", async () => {
      const wedding = await day.dayWedding("E2E-Cues Live", creative);
      await add({ functionId: wedding.functionId }, wedding.projectId);
      expect(await read(wedding.projectId, creative.subject)).toMatchObject({
        isLive: false,
        cues: null,
        sent: null,
      });
      await day.suite.prisma.weddingFunction.update({
        where: { id: wedding.functionId },
        data: { status: "confirmed", readinessStatus: "live", wentLiveAt: new Date() },
      });
      expect(await read(wedding.projectId, creative.subject)).toMatchObject({
        isLive: true,
        cues: [{ title: "Doors open" }],
      });
    });
  });

  it("is printed as its reader has it, and only by them", async () => {
    const wedding = await day.dayWedding("E2E-Cues Paper", creative);
    const { projectId } = wedding;
    const path = `${PAGE}/functions/${wedding.functionId}/link`;
    const print = (who: string) => day.on(who, "post", projectId, path, {});
    expect(messageOf(await print(PM))).toMatch(/nothing on it to print/);
    await add({ functionId: wedding.functionId, notes: "Lights at half" }, projectId);
    const link = await print(PM);
    expect(link.status, JSON.stringify(link.body)).toBe(201);
    expect(link.body.data.url).toEqual(expect.any(String));
    // Creative has been sent nothing, so there is nothing of it for them to print.
    expect((await print(creative.subject)).status).toBe(409);
    expect((await print(hospitality.subject)).status).toBe(404);
  });

  it("gives whoever runs the wedding a look at the run of show when the day moves (AC-29.2)", async () => {
    const wedding = await day.dayWedding("E2E-Cues Moved");
    await add({ functionId: wedding.functionId }, wedding.projectId);
    const path = `/functions/${wedding.functionId}`;
    const functionDate = `${YEAR}-11-22`;
    expect((await day.on(PM, "patch", wedding.projectId, path, { functionDate })).status).toBe(200);
    const steps = await day.suite.prisma.taskStep.findMany({
      where: { task: { projectId: wedding.projectId } },
      select: { title: true },
    });
    expect(steps.map(({ title }) => title)).toContainEqual(
      expect.stringMatching(/^Run of show of the .+: 1 moment$/),
    );
  });

  it("AC-07.3: has a moment of one function on that function alone", async () => {
    const { projectId, functionId: sangeet } = await day.dayWedding("E2E-Cues Two");
    const { id: pheras } = await day.add(projectId, { name: "Pheras" });
    const cue = cueOf({ functionId: pheras, title: "Baraat arrives" });
    expect((await day.on(PM, "post", projectId, `${PAGE}/cues`, cue)).status).toBe(201);
    const res = await day.on(PM, "get", projectId, PAGE);
    const sheets = (res.body.data.functions as FunctionRunOfShow[]).map(
      ({ function: { id: of }, cues }) => [of, (cues ?? []).map(({ title }) => title)],
    );
    expect(Object.fromEntries(sheets)).toEqual({ [sangeet]: [], [pheras]: ["Baraat arrives"] });
  });

  it("is not there for a family, nor while the wedding day is switched off", async () => {
    const family = await day.suite.family("fam", id);
    const refused = await day.on(family.subject, "get", id, PAGE);
    expect([403, 404]).toContain(refused.status);
    await day.weddingDay(false);
    expect((await day.on(PM, "get", id, PAGE)).status).toBe(404);
    await day.weddingDay(true);
  });
});
