import { addDays, indiaDay, type TeamToday, type WeddingToday } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { storedDay } from "../src/db/stored-times.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";
const TODAY = "/projects-admin/today";
const HOUR_MS = 60 * 60_000;

/** What is on today at the weddings somebody opens, and what of it is theirs (TW-01, D-421). */
describe("What is on today (e2e)", () => {
  let day: WeddingDaySuite;
  let kabir: Login;
  let stranger: Login;
  let at: { readonly projectId: string; readonly functionId: string };

  const today = async (who: string): Promise<WeddingToday | undefined> => {
    const res = await day.suite.call(who, "get", TODAY);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { weddings } = res.body.data as TeamToday;
    return weddings.find(({ wedding }) => wedding.id === at.projectId);
  };
  const putFunctionOn = (date: string, live: object = {}) =>
    day.suite.prisma.weddingFunction.update({
      where: { id: at.functionId },
      data: { functionDate: storedDay(date), ...live },
    });
  /** Kabir's shift around now, as the roster keeps it. */
  const shiftOf = async (status: "planned" | "confirmed", toldAt: Date | null) => {
    const { prisma } = day.suite;
    const now = Date.now();
    return prisma.staffAssignment.create({
      data: {
        ...{ ...at, userId: kabir.userId, onSiteRole: "guests", status, toldAt },
        shiftStart: new Date(now - HOUR_MS),
        shiftEnd: new Date(now + HOUR_MS),
        createdBy: await day.suite.userId(PM),
      },
    });
  };
  const cue = async (title: string, minutes: number, ownerUserId: string) =>
    day.suite.prisma.runOfShowItem.create({
      data: {
        ...{ ...at, sequence: minutes, cue: title, ownerUserId },
        plannedStart: new Date(Date.now() + minutes * 60_000),
        createdBy: await day.suite.userId(PM),
      },
    });

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Today");
    kabir = await day.suite.staff("kabir", "hospitality");
    stranger = await day.suite.staff("stranger", "creative");
    at = await day.dayWedding("E2E-Today Wedding", kabir);
  });
  afterAll(async () => day.suite.close());

  it("has nothing of a wedding on another day", async () => {
    expect(await today(PM)).toBeUndefined();
  });

  it("has the function of today for whoever opens the wedding, and nothing for anybody else", async () => {
    await putFunctionOn(indiaDay(new Date()));
    const mine = await today(kabir.subject);
    expect(mine).toMatchObject({ functions: [{ id: at.functionId, name: "Sangeet" }], call: null });
    expect(mine?.shifts).toEqual([]);
    expect(await today(PM)).toBeDefined();
    expect(await today(stranger.subject)).toBeUndefined();
    expect((await day.suite.call("local:client", "get", TODAY)).status).toBe(404);
  });

  it("has somebody's own shift once they were sent it, and says when they came", async () => {
    const { id } = await shiftOf("planned", null);
    expect((await today(kabir.subject))?.shifts).toEqual([]);
    const { prisma } = day.suite;
    await prisma.staffAssignment.update({
      where: { id },
      data: { status: "confirmed", toldAt: new Date() },
    });
    expect((await today(kabir.subject))?.shifts).toMatchObject([{ id, status: "confirmed" }]);
    expect((await today(PM))?.shifts).toEqual([]);
    const path = `/roster/shifts/${id}/status`;
    const here = { status: "on_duty", version: 1 };
    expect((await day.on(kabir.subject, "put", at.projectId, path, here)).status).toBe(200);
    const [shift] = (await today(kabir.subject))?.shifts ?? [];
    expect(shift).toMatchObject({ status: "on_duty", onDutyAt: expect.any(String) });
  });

  it("names the next moment somebody calls, once the function goes on", async () => {
    await cue("Later", 90, kabir.userId);
    const next = await cue("The cake", 30, kabir.userId);
    await cue("The PM's", 10, await day.suite.userId(PM));
    expect((await today(kabir.subject))?.call).toBeNull();
    // Since yesterday evening: it still goes on after midnight.
    const wentLiveAt = new Date(Date.now() - 2 * HOUR_MS);
    const live = { status: "confirmed", readinessStatus: "live", wentLiveAt };
    await putFunctionOn(addDays(indiaDay(new Date()), -1), live);
    const { call, functions } = (await today(kabir.subject)) ?? {};
    expect(functions).toHaveLength(1);
    expect(call).toMatchObject({ id: next.id, functionId: at.functionId, title: "The cake" });
    expect((await today(PM))?.call).toMatchObject({ title: "The PM's" });
  });

  it("is not there while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect((await day.suite.call(PM, "get", TODAY)).status).toBe(404);
    await day.weddingDay(true);
  });
});
