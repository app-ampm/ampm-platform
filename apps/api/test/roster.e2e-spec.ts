import type { Shift, ShiftCreateInput, WeddingRoster } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const PAGE = "/roster";
const FROM = `${YEAR}-11-21T10:30:00.000Z`; // 16:00 in India
const UNTIL = `${YEAR}-11-21T19:30:00.000Z`; // 01:00, the night after

/** Who of AMPM's is where at a wedding, and when (TW-72, GP-30, D-409). */
describe("The staff roster (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let creative: Login;
  let vendors: Login;
  let rsvp: Login;
  let id: string;
  let functionId: string;

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Roster");
    hospitality = await day.suite.staff("hl", "hospitality");
    creative = await day.suite.staff("cd", "creative");
    vendors = await day.suite.staff("vc", "vendor_coordinator");
    rsvp = await day.suite.staff("rg", "rsvp_team");
    const team = [hospitality, creative, vendors, rsvp];
    ({ projectId: id, functionId } = await day.dayWedding("E2E-Roster Asha", ...team));
  });
  afterAll(async () => day.suite.close());

  const read = async (subject = PM, projectId = id): Promise<WeddingRoster> => {
    const res = await day.on(subject, "get", projectId, PAGE);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const shiftOf = async (
    who: Login,
    extra: Partial<ShiftCreateInput> = {},
  ): Promise<ShiftCreateInput> => ({
    userId: await day.suite.userId(who.subject),
    functionId,
    role: "floater",
    startsAt: FROM,
    endsAt: UNTIL,
    notes: null,
    ...extra,
  });
  const add = async (
    who: Login,
    extra: Partial<ShiftCreateInput> = {},
    projectId = id,
  ): Promise<Shift> => {
    const known = (await read(PM, projectId)).shifts.map((shift) => shift.id);
    const res = await day.on(PM, "post", projectId, `${PAGE}/shifts`, await shiftOf(who, extra));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const { shifts } = res.body.data as WeddingRoster;
    const made = shifts.find((shift) => !known.includes(shift.id));
    if (!made) throw new Error("no shift was added");
    return made;
  };
  const send = (who = PM, projectId = id) => day.on(who, "post", projectId, `${PAGE}/sendings`, {});
  const change = (shiftId: string, body: object, who = PM) =>
    day.on(who, "patch", id, `${PAGE}/shifts/${shiftId}`, body);
  const find = async (shiftId: string, who = PM) =>
    (await read(who)).shifts.find((shift) => shift.id === shiftId);
  const move = async (who: string, shiftId: string, status: Shift["status"], version?: number) => {
    const seen = version ?? (await find(shiftId))?.version ?? 1;
    return day.on(who, "put", id, `${PAGE}/shifts/${shiftId}/status`, { status, version: seen });
  };
  /** How often somebody has been told of their times at this wedding. */
  const heard = async (who: Login): Promise<number> =>
    day.suite.prisma.notification.count({
      where: {
        recipientId: await day.suite.userId(who.subject),
        templateKey: "roster.sent",
        channel: "in_app",
      },
    });

  describe("the roster", () => {
    it("has everybody's shifts in the order of the clock, for those who write it", async () => {
      const late = await add(creative, { role: "design", notes: "Bring the ladder" });
      const early = await add(rsvp, { functionId: null, startsAt: `${YEAR}-11-21T02:30:00.000Z` });
      const { shifts, people, functions, longestDayHours } = await read(hospitality.subject);
      expect(shifts.map((shift) => shift.id)).toEqual([early.id, late.id]);
      expect(late).toMatchObject({
        functionId,
        role: "design",
        startsAt: FROM,
        endsAt: UNTIL,
        notes: "Bring the ladder",
        status: "planned",
        isToTell: true,
        version: 1,
      });
      expect(functions.map(({ name }) => name)).toEqual(["Sangeet"]);
      const userId = await day.suite.userId(creative.subject);
      expect(people).toContainEqual({ id: userId, name: expect.any(String) });
      expect(longestDayHours).toBe(12);
      const [made] = await auditsOf(day.suite, late.id);
      expect(made).toMatchObject({ action: "create" });
    });

    it("takes nobody from outside the wedding, no other function and no time that runs back", async () => {
      const outsider = await day.suite.staff("cd2", "creative");
      const post = async (extra: Partial<ShiftCreateInput>, who = creative) =>
        day.on(PM, "post", id, `${PAGE}/shifts`, await shiftOf(who, extra));
      const stranger = await post({}, outsider);
      expect(stranger.status).toBe(400);
      expect(faultsOf(stranger)).toEqual({ userId: "Choose someone who is on this wedding" });
      expect(faultsOf(await post({ endsAt: FROM }))).toEqual({
        endsAt: "It ends before it starts",
      });
      expect((await post({ functionId: NOBODY })).status).toBe(404);
      const other = await day.dayWedding("E2E-Roster Other");
      expect((await post({ functionId: other.functionId })).status).toBe(404);
    });

    it("lets two shifts overlap, for the page to warn of", async () => {
      const first = await add(vendors, { role: "vendor_liaison" });
      const second = await add(vendors, { functionId: null });
      expect([await find(first.id), await find(second.id)].every(Boolean)).toBe(true);
    });

    it("says when somebody is at another wedding, and never which one", async () => {
      const other = await day.dayWedding("E2E-Roster Elsewhere", rsvp);
      const at = { functionId: null, startsAt: FROM, endsAt: UNTIL };
      await add(rsvp, at, other.projectId);
      const userId = await day.suite.userId(rsvp.subject);
      const { elsewhere } = await read();
      expect(elsewhere).toEqual([{ userId, startsAt: FROM, endsAt: UNTIL }]);
      // Whoever reads only their own learns nothing of anybody's other weddings.
      expect((await read(creative.subject)).elsewhere).toEqual([]);
    });
  });

  describe("sending everyone their times", () => {
    it("shows somebody their own shifts from then on, and tells only those with news", async () => {
      expect((await read(creative.subject)).shifts).toEqual([]);
      const [creativeHeard, rsvpHeard] = [await heard(creative), await heard(rsvp)];
      expect((await send()).status).toBe(201);
      const own = await read(creative.subject);
      expect(own.people).toEqual([]);
      expect(own.shifts).toHaveLength(1);
      expect(own.shifts[0]).toMatchObject({ status: "confirmed", isToTell: false });
      expect(await heard(creative)).toBe(creativeHeard + 1);
      const again = await send();
      expect(again.status).toBe(409);
      expect(messageOf(again)).toBe("Everybody knows their times already");
      // One person's change is that person's news alone.
      const [shift] = own.shifts;
      if (!shift) throw new Error("no shift");
      expect((await change(shift.id, { notes: "And the lights" })).status).toBe(200);
      expect(await find(shift.id)).toMatchObject({ status: "planned", isToTell: true, version: 2 });
      expect(await find(shift.id, creative.subject)).toMatchObject({ notes: "And the lights" });
      await send();
      expect(await heard(creative)).toBe(creativeHeard + 2);
      expect(await heard(rsvp)).toBe(rsvpHeard + 1);
    });

    it("takes somebody off and tells them so, or says nothing where they never knew", async () => {
      const known = await add(creative, { startsAt: `${YEAR}-11-21T11:30:00.000Z` });
      await send();
      const before = await heard(creative);
      expect((await move(PM, known.id, "cancelled")).status).toBe(200);
      expect(await find(known.id)).toMatchObject({ status: "cancelled", isToTell: true });
      expect(await find(known.id, creative.subject)).toBeUndefined();
      expect((await change(known.id, { notes: "x" })).status).toBe(409);
      await send();
      expect(await heard(creative)).toBe(before + 1);
      expect(await find(known.id)).toBeUndefined();

      const unknown = await add(creative);
      expect((await move(PM, unknown.id, "cancelled")).status).toBe(200);
      expect(await find(unknown.id)).toBeUndefined();
      expect((await send()).status).toBe(409);
    });

    it("gives a shift to somebody else, and both hear of it", async () => {
      const shift = await add(creative, { role: "transport" });
      await send();
      const before = [await heard(creative), await heard(vendors)];
      const userId = await day.suite.userId(vendors.subject);
      const res = await change(shift.id, { userId });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const { shifts } = res.body.data as WeddingRoster;
      const mine = shifts.filter(({ role }) => role === "transport");
      expect(mine.map(({ person, status }) => [person.id, status])).toEqual([
        [await day.suite.userId(creative.subject), "cancelled"],
        [userId, "planned"],
      ]);
      await send();
      expect([await heard(creative), await heard(vendors)]).toEqual(before.map((n) => n + 1));
    });
  });

  it("gives whoever runs the wedding a look at the shifts when the day moves (AC-29.2)", async () => {
    const wedding = await day.dayWedding("E2E-Roster Moved", creative);
    await add(creative, { functionId: wedding.functionId }, wedding.projectId);
    const path = `/functions/${wedding.functionId}`;
    const functionDate = `${YEAR}-11-22`;
    expect((await day.on(PM, "patch", wedding.projectId, path, { functionDate })).status).toBe(200);
    const steps = await day.suite.prisma.taskStep.findMany({
      where: { task: { projectId: wedding.projectId } },
      select: { title: true },
    });
    const titles = steps.map(({ title }) => title);
    expect(titles).toContainEqual(expect.stringMatching(/^Roster of the .+: 1 shift$/));
  });

  describe("on the day", () => {
    it("is said by whoever is on the shift, with a way back", async () => {
      const shift = await add(creative, { role: "floater" });
      // They know nothing of it yet, so it isn't there.
      expect((await move(creative.subject, shift.id, "on_duty")).status).toBe(404);
      await send();
      expect((await move(creative.subject, shift.id, "on_duty")).status).toBe(200);
      const on = await find(shift.id);
      expect(on).toMatchObject({ status: "on_duty", onDutyAt: expect.any(String) });
      expect((await move(creative.subject, shift.id, "off_duty")).status).toBe(200);
      expect(await find(shift.id)).toMatchObject({ offDutyAt: expect.any(String) });
      expect((await move(hospitality.subject, shift.id, "on_duty")).status).toBe(200);
      const back = await find(shift.id);
      expect(back).toMatchObject({ onDutyAt: on?.onDutyAt, offDutyAt: null });
      expect((await move(creative.subject, shift.id, "confirmed")).status).toBe(200);
      expect(await find(shift.id)).toMatchObject({ status: "confirmed", onDutyAt: null });
      expect((await move(creative.subject, shift.id, "on_duty", 1)).status).toBe(409);
      expect((await move(creative.subject, shift.id, "cancelled")).status).toBe(403);
      expect((await move(vendors.subject, shift.id, "on_duty")).status).toBe(404);
      const planned = await add(creative);
      expect((await move(PM, planned.id, "confirmed")).status).toBe(403);
    });
  });

  describe("who may do what (permission-matrix §5.13, note 42)", () => {
    it.each(["cd", "vc", "rg"])("lets %s read their own and write nothing", async (role) => {
      const who = { cd: creative, vc: vendors, rg: rsvp }[role];
      if (!who) throw new Error("no such login");
      const userId = await day.suite.userId(who.subject);
      const { shifts, people } = await read(who.subject);
      expect(shifts.length).toBeGreaterThan(0);
      expect(shifts.every(({ person }) => person.id === userId)).toBe(true);
      expect(people).toEqual([]);
      const post = await day.on(who.subject, "post", id, `${PAGE}/shifts`, await shiftOf(who));
      // A right to one's own says nothing of the others', so what they may not do is not there.
      expect(post.status).toBe(404);
      const [own] = shifts;
      expect((await change(own?.id ?? "", { notes: "x" }, who.subject)).status).toBe(404);
      expect((await send(who.subject)).status).toBe(404);
    });

    it("has no roster for Finance, for whoever is not on the wedding, or for the family", async () => {
      const stranger = await day.suite.staff("hl2", "hospitality");
      const family = await day.suite.family("bride", id);
      for (const subject of ["local:fa", stranger.subject, family.subject]) {
        const res = await day.on(subject, "get", id, PAGE);
        expect([403, 404], subject).toContain(res.status);
      }
    });

    it("is not there while the wedding day is switched off", async () => {
      await day.weddingDay(false);
      expect((await day.on(PM, "get", id, PAGE)).status).toBe(404);
      await day.weddingDay(true);
    });
  });
});
