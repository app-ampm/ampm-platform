import { addDays, indiaDay, type KeptWeddings } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const LIST = "/day-phone/weddings";
const PM = "local:pm";
const today = indiaDay(new Date());

/** What a phone keeps of a wedding for when there is no signal (phase 4, D-412). */
describe("the weddings a phone keeps (e2e)", () => {
  let day: WeddingDaySuite;
  const read = async (subject: string): Promise<KeptWeddings> => {
    const res = await day.suite.call(subject, "get", LIST);
    expect(res.status).toBe(200);
    return res.body.data as KeptWeddings;
  };
  const ids = async (subject: string) =>
    (await read(subject)).weddings.map(({ wedding }) => wedding.id);
  /** A wedding of three days that starts so many days from today. */
  const wedding = async (name: string, startsIn: number, ...team: readonly Login[]) => {
    const { projectId } = await day.dayWedding(name, ...team);
    const dateFrom = new Date(addDays(today, startsIn));
    const dateTo = new Date(addDays(today, startsIn + 2));
    const data = { dateFrom, dateTo };
    await day.suite.prisma.weddingProject.update({ where: { id: projectId }, data });
    return projectId;
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-DayPhone");
  });
  afterAll(() => day.suite.close());

  it("keeps those near their day, the soonest first, from a week before to two days after", async () => {
    const isIn = [await wedding("Over", -4), await wedding("Now", -1), await wedding("Soon", 7)];
    const isOut = [await wedding("Long over", -5), await wedding("Later", 8)];
    const { weddings, closesAfterHours, signInEndsAt } = await read(PM);
    const kept = weddings.map(({ wedding: { id } }) => id);
    expect(kept.filter((id) => [...isIn, ...isOut].includes(id))).toEqual(isIn);
    expect(closesAfterHours).toBe(72);
    expect(new Date(signInEndsAt ?? 0).getTime()).toBeGreaterThan(Date.now());
    const soon = weddings.find(({ wedding: { id } }) => id === isIn[2]);
    expect(soon).toMatchObject({ from: today, until: addDays(today, 11) });
  });

  it("keeps only the weddings somebody is on the team of, a Super Admin's too, and none of a closed one", async () => {
    const projectId = await wedding("Team", 1);
    expect(await ids(PM)).toContain(projectId);
    expect(await ids("local:admin")).not.toContain(projectId);
    const where = { id: projectId };
    await day.suite.prisma.weddingProject.update({ where, data: { status: "closed" } });
    expect(await ids(PM)).not.toContain(projectId);
  });

  it("lets go of a wedding whoever was taken off its team", async () => {
    const projectId = await wedding("Left", 1);
    const { subject } = await day.suite.staff("Left Alone", "hospitality", projectId);
    const userId = await day.suite.userId(subject);
    expect(await ids(subject)).toEqual([projectId]);
    const where = { projectId_userId: { projectId, userId } };
    const data = { status: "removed", deletedAt: new Date() } as const;
    await day.suite.prisma.projectMember.update({ where, data });
    expect(await ids(subject)).toEqual([]);
  });

  it("isn't there for a family, nor while the wedding day is switched off", async () => {
    expect((await day.suite.call("local:client", "get", LIST)).status).toBe(404);
    await day.weddingDay(false);
    expect((await day.suite.call(PM, "get", LIST)).status).toBe(404);
    await day.weddingDay(true);
  });
});
