import { indiaDay, type FunctionChecks, type WeddingProjectStatus } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { EndedExceptions } from "../src/modules/readiness/ended-exceptions.service.js";
import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";
const SA = "local:admin";
const HOUR_MS = 60 * 60_000;
const SLIP = { reason: "Pressed by mistake" };

type Day = { readonly projectId: string; readonly functionId: string };

/** The moves of the wedding day and the way back from each (phase 4 slice 5a, AC-13.1, D-419). */
describe("Going live (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let vendors: Login;

  const wedding = (who: string, projectId: string, verb: string, body: object = {}) =>
    day.on(who, "post", projectId, `/${verb}`, body);
  const move = (who: string, { projectId, functionId }: Day, verb: string, body: object = {}) =>
    day.on(who, "post", projectId, `/functions/${functionId}/${verb}`, body);
  const statusOf = async (projectId: string): Promise<WeddingProjectStatus> =>
    (await day.on(PM, "get", projectId, "")).body.data.status;
  const functionOf = async ({ projectId, functionId }: Day): Promise<FunctionChecks> => {
    const { functions } = (await day.on(PM, "get", projectId, "/readiness")).body.data;
    return (functions as FunctionChecks[]).find((one) => one.function.id === functionId) as never;
  };
  const set = (projectId: string, status: WeddingProjectStatus) =>
    day.suite.prisma.weddingProject.update({ where: { id: projectId }, data: { status } });
  const confirm = async ({ projectId, functionId }: Day) =>
    expect((await day.at(PM, "post", projectId, `/${functionId}/confirm`)).status).toBe(200);

  /** A wedding that is getting ready, with a confirmed sangeet whose checks are all done. */
  const readyDay = async (name: string): Promise<Day> => {
    const made = await day.dayWedding(name, hospitality, vendors);
    await set(made.projectId, "pre_production");
    await confirm(made);
    await day.startChecks(made.projectId);
    await day.finishChecks(made.projectId);
    return made;
  };
  const told = async (templateKey: string, subject: string, entityId: string) => {
    const recipientId = await day.suite.userId(subject);
    const where = { recipientId, templateKey, entityId, channel: "in_app" };
    return day.suite.prisma.notification.count({ where: where as never });
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Moves");
    hospitality = await day.suite.staff("hl", "hospitality");
    vendors = await day.suite.staff("vc", "vendor_coordinator");
  });
  afterAll(async () => day.suite.close());

  it("AC-13.1: names the check that is still open, and lets it begin once it is done", async () => {
    const at = await day.dayWedding("Permit", hospitality);
    expect(messageOf(await move(PM, at, "go-live"))).toContain("isn’t getting ready yet");
    await set(at.projectId, "pre_production");
    expect(messageOf(await move(PM, at, "go-live"))).toMatch(/^Confirm the /);
    await confirm(at);
    expect(messageOf(await move(PM, at, "go-live"))).toMatch(/its checks first$/);
    await day.startChecks(at.projectId);
    const many = await move(PM, at, "go-live");
    expect(many.status).toBe(409);
    expect(messageOf(many)).toMatch(/“.+”, “.+”, “.+” and \w+ more are still open/);
    const [permit, ...rest] = await day.checks(at.projectId);
    if (!permit) throw new Error("no checks");
    for (const { id, version } of rest) {
      const path = `/readiness/checks/${id}/status`;
      await day.on(PM, "put", at.projectId, path, { status: "done", version });
    }
    const one = await move(PM, at, "go-live");
    expect(one.status).toBe(409);
    expect(messageOf(one)).toContain(`“${permit.title}” is still open`);
    await day.finishChecks(at.projectId);

    const begun = await move(PM, at, "go-live");
    expect(begun.status, JSON.stringify(begun.body)).toBe(200);
    expect(await functionOf(at)).toMatchObject({
      readiness: "live",
      function: { wentLiveAt: expect.any(String), endedAt: null },
    });
    expect((await move(PM, at, "go-live")).status).toBe(409);
  });

  it("takes the wedding live with its first function, and tells its team", async () => {
    const at = await readyDay("First");
    expect((await move(PM, at, "go-live")).status).toBe(200);
    expect(await statusOf(at.projectId)).toBe("live");
    const last = (await auditsOf(day.suite, at.projectId)).at(-1);
    expect(last).toMatchObject({
      beforeJson: { status: "pre_production" },
      afterJson: { status: "live", with: "its first function" },
    });
    expect(await told("wedding.live.team", hospitality.subject, at.projectId)).toBe(1);
    expect(await told("wedding.live.team", PM, at.projectId)).toBe(0);
  });

  it("an exception holds until its time and not a moment longer (AC-13.2)", async () => {
    const at = await readyDay("Exception");
    const [check] = await day.checks(at.projectId);
    if (!check) throw new Error("no check");
    const until = new Date(Date.now() - HOUR_MS);
    const by = { exceptionAskedBy: await day.suite.userId(PM), exceptionAskedAt: new Date(0) };
    const answered = {
      exceptionAnsweredBy: await day.suite.userId(SA),
      exceptionAnsweredAt: new Date(1),
      exceptionAnswer: "A marshal is on site",
    };
    const allowed = (exceptionUntil: Date) =>
      day.suite.prisma.checklistItem.update({
        where: { id: check.id },
        data: {
          status: "pending",
          completedAt: null,
          completedBy: null,
          exceptionStatus: "allowed",
          exceptionReason: "The officer is late",
          exceptionCover: "Extinguishers",
          exceptionUntil,
          ...by,
          ...answered,
        },
      });
    await allowed(until);
    // The job that writes it down as ended has not run: the moment itself refuses.
    expect(messageOf(await move(PM, at, "go-live"))).toContain(`“${check.title}” is still open`);
    await allowed(new Date(Date.now() + HOUR_MS));
    expect((await move(PM, at, "go-live")).status).toBe(200);
    // Once it goes on, the time of the exception matters to nobody.
    await allowed(until);
    await day.suite.app.get(EndedExceptions).run(new Date());
    expect((await functionOf(at)).readiness).toBe("live");
  });

  it("is Hospitality's too, on the day alone, and nobody else's", async () => {
    const at = await readyDay("Hands");
    const early = await move(hospitality.subject, at, "go-live");
    expect(early.status).toBe(403);
    expect(messageOf(early)).toContain("on its day");
    for (const verb of ["go-live", "finish"]) {
      const refused = await move(vendors.subject, at, verb);
      expect(refused.status).toBe(verb === "finish" ? 409 : 403);
    }
    const functionDate = new Date(indiaDay(new Date()));
    const where = { id: at.functionId };
    await day.suite.prisma.weddingFunction.update({ where, data: { functionDate } });
    expect((await move(hospitality.subject, at, "go-live")).status).toBe(200);
    expect((await move(hospitality.subject, at, "finish")).status).toBe(403);
    expect((await move("local:fa", at, "finish")).status).toBe(404);
    const back = { from: "live", ...SLIP };
    expect((await move(vendors.subject, at, "take-back", back)).status).toBe(403);
    expect((await move(hospitality.subject, at, "take-back", back)).status).toBe(200);
    expect((await functionOf(at)).readiness).toBe("ready");
    const family = await day.suite.family("bride", at.projectId);
    expect((await move(family.subject, at, "go-live")).status).toBe(404);
  });

  it("goes back one step at a time, with why, and a second press does nothing", async () => {
    const at = await readyDay("Back");
    await move(PM, at, "go-live");
    const { wentLiveAt } = (await functionOf(at)).function;
    expect((await move(PM, at, "finish")).status).toBe(200);
    expect(await functionOf(at)).toMatchObject({
      readiness: "completed",
      function: { wentLiveAt, endedAt: expect.any(String) },
    });
    expect(messageOf(await move(PM, at, "finish"))).toContain("is over already");
    expect(messageOf(await move(PM, at, "go-live"))).toContain("Take that back first");
    const back = { from: "completed", ...SLIP };
    expect(faultsOf(await move(PM, at, "take-back", { from: "completed", reason: " " }))).toEqual({
      reason: "Say why",
    });
    expect((await move(PM, at, "take-back", back)).status).toBe(200);
    expect(await functionOf(at)).toMatchObject({
      readiness: "live",
      function: { wentLiveAt, endedAt: null },
    });
    expect((await move(PM, at, "take-back", back)).status).toBe(409);
    expect((await auditsOf(day.suite, at.functionId)).at(-1)).toMatchObject({
      beforeJson: { readiness: "completed" },
      afterJson: { readiness: "live", reason: SLIP.reason },
    });
    // What is going on is not cancelled, and its wedding does not go back under it.
    const cancelled = await day.at(PM, "post", at.projectId, `/${at.functionId}/cancel`);
    expect(messageOf(cancelled)).toContain("is going on now");
    const under = await wedding(PM, at.projectId, "take-back", { from: "live", ...SLIP });
    expect(messageOf(under)).toContain("went live already");

    expect((await move(SA, at, "take-back", { from: "live", ...SLIP })).status).toBe(200);
    expect(await functionOf(at)).toMatchObject({
      readiness: "ready",
      function: { wentLiveAt: null, endedAt: null },
    });
    for (const [from, to] of [
      ["live", "ready"],
      ["ready", "pre_production"],
    ] as const) {
      const res = await wedding(PM, at.projectId, "take-back", { from, ...SLIP });
      expect(res.body.data).toMatchObject({ status: to });
      expect((await wedding(PM, at.projectId, "take-back", { from, ...SLIP })).status).toBe(409);
    }
  });

  it("a function that is over stays over once its wedding is being closed, or is on hold", async () => {
    const at = await readyDay("Closing");
    await move(PM, at, "go-live");
    await move(PM, at, "finish");
    const back = { from: "completed", ...SLIP };
    expect((await wedding(PM, at.projectId, "start-closing")).status).toBe(200);
    const closing = await move(PM, at, "take-back", back);
    expect([closing.status, messageOf(closing)]).toEqual([
      409,
      "This wedding is being closed, so nothing of it can go live again",
    ]);
    const onHold = { status: "on_hold", statusBeforeHold: "live", onHoldReason: "Dates" } as const;
    const where = { id: at.projectId };
    await day.suite.prisma.weddingProject.update({ where, data: onHold });
    const held = await move(SA, at, "take-back", back);
    expect([held.status, messageOf(held)]).toEqual([409, "This wedding is on hold"]);
    expect((await functionOf(at)).readiness).toBe("completed");
    const again = { status: "live", statusBeforeHold: null, onHoldReason: null } as const;
    await day.suite.prisma.weddingProject.update({ where, data: again });
    expect((await move(PM, at, "take-back", back)).status).toBe(200);
  });

  it("a wedding is ready once every confirmed function is, by its Project Manager or a Super Admin", async () => {
    const at = await day.dayWedding("Whole", hospitality);
    const { projectId } = at;
    await set(projectId, "pre_production");
    expect(messageOf(await wedding(PM, projectId, "mark-ready"))).toContain("None of its");
    await confirm(at);
    await day.startChecks(projectId);
    expect(messageOf(await wedding(PM, projectId, "mark-ready"))).toContain("isn’t ready yet");
    await day.finishChecks(projectId);
    expect(messageOf(await wedding(PM, projectId, "go-live"))).toContain("as ready first");
    expect((await wedding(hospitality.subject, projectId, "mark-ready")).status).toBe(403);
    expect((await wedding(SA, projectId, "mark-ready")).body.data.status).toBe("ready");
    expect((await wedding(SA, projectId, "mark-ready")).status).toBe(409);
    expect((await wedding(PM, projectId, "go-live")).body.data.status).toBe("live");
    expect(messageOf(await wedding(PM, projectId, "go-live"))).toContain("live already");
  });

  it("a wedding is closed once every function of it is over, by its Project Manager or a Super Admin", async () => {
    const at = await readyDay("Over");
    const { projectId, functionId } = at;
    expect(messageOf(await wedding(PM, projectId, "start-closing"))).toContain("isn’t live");
    await move(PM, at, "go-live");
    const going = await wedding(PM, projectId, "start-closing");
    expect(going.status).toBe(409);
    expect(messageOf(going)).toContain("isn’t over yet");
    await move(PM, at, "finish");
    // One that never went live here is over once its day is.
    const { id: brunch } = await day.add(projectId, { startTime: "11:00", name: "Brunch" });
    expect(messageOf(await wedding(PM, projectId, "start-closing"))).toBe("Brunch isn’t over yet");
    const functionDate = new Date("2026-12-01");
    await day.suite.prisma.weddingFunction.update({
      where: { id: brunch },
      data: { functionDate },
    });
    expect((await wedding(hospitality.subject, projectId, "start-closing")).status).toBe(403);
    expect((await wedding(SA, projectId, "start-closing")).body.data.status).toBe("closure");
    expect(messageOf(await wedding(PM, projectId, "start-closing"))).toContain("closed already");
    expect(await told("wedding.closing.team", hospitality.subject, projectId)).toBe(1);
    expect((await functionOf({ projectId, functionId })).readiness).toBe("completed");
  });

  it("is not there while the wedding day is switched off", async () => {
    const at = await readyDay("Off");
    await day.weddingDay(false);
    expect((await wedding(PM, at.projectId, "mark-ready")).status).toBe(404);
    expect((await move(PM, at, "go-live")).status).toBe(404);
    await day.weddingDay(true);
  });
});
