import type { ReadinessCheck, WeddingReadiness } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { EndedExceptions } from "../src/modules/readiness/ended-exceptions.service.js";
import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";
const SA = "local:admin";
const HOUR_MS = 60 * 60_000;

type Method = Parameters<WeddingDaySuite["on"]>[1];

/** Going live with a required check still open (AC-13.2, Q10, D-402). */
describe("Exceptions to a check (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let id: string;

  const ahead = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();
  const wish = (more: object = {}) => ({
    reason: "The fire officer comes on Monday",
    cover: "Two hotel extinguishers and a fire marshal on site",
    until: ahead(48),
    ...more,
  });
  const at = (subject: string, method: Method, check: ReadinessCheck, path = "", body?: object) =>
    day.on(subject, method, id, `/readiness/checks/${check.id}/exception${path}`, body);
  const ask = (subject: string, check: ReadinessCheck, more: object = {}) =>
    at(subject, "post", check, "", { version: check.version, ...wish(more) });
  const answer = (subject: string, check: ReadinessCheck, more: object = {}) =>
    at(subject, "put", check, "/answer", {
      version: check.version,
      isAllowed: true,
      answer: "The hotel confirmed the marshal",
      ...more,
    });
  const permit = async (): Promise<ReadinessCheck> => {
    const [check] = await day.checks(id);
    if (!check) throw new Error("no check");
    return check;
  };
  const readiness = async () =>
    ((await day.on(PM, "get", id, "/readiness")).body.data as WeddingReadiness).functions[0]
      ?.readiness;
  const told = async (subject: string, key: string) => {
    const recipientId = await day.suite.userId(subject);
    return day.suite.prisma.notification.count({
      where: { recipientId, templateKey: key, entityId: id, channel: "in_app" },
    });
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Exceptions");
    hospitality = await day.suite.staff("hl", "hospitality");
    ({ projectId: id } = await day.dayWedding("Exceptions", hospitality));
    await day.startChecks(id);
    const [, ...others] = await day.checks(id);
    for (const { id: checkId, version } of others) {
      const path = `/readiness/checks/${checkId}/status`;
      await day.on(PM, "put", id, path, { status: "done", version });
    }
    expect(await readiness()).toBe("in_progress");
  });
  afterAll(async () => day.suite.close());

  it("AC-13.2: are asked for by whoever works on the checks, with why, what covers for it and until when", async () => {
    const check = await permit();
    const nothing = { reason: "", cover: " ", until: ahead(1), version: check.version };
    expect(faultsOf(await at(hospitality.subject, "post", check, "", nothing))).toEqual({
      reason: "Say why it can’t be done in time",
      cover: "Say what covers for it meanwhile",
    });
    expect(faultsOf(await ask(hospitality.subject, check, { until: ahead(-1) }))).toEqual({
      until: "Choose a time that is still to come",
    });
    expect((await ask("local:fa", check)).status).toBe(404);
    const res = await ask(hospitality.subject, check);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect((await permit()).exception).toMatchObject({
      status: "asked",
      reason: "The fire officer comes on Monday",
      askedBy: "E2E-Exceptions hl",
      answer: null,
    });
    // Asking opens nothing, and nobody asks twice.
    expect(await readiness()).toBe("in_progress");
    expect((await ask(PM, await permit())).status).toBe(409);
    expect(await told(SA, "readiness.exception_asked")).toBe(1);
    expect(await told(PM, "readiness.exception_asked")).toBe(0);
  });

  it("AC-13.2: are allowed by a Super Admin alone, and the function is ready while they stand", async () => {
    const check = await permit();
    expect((await answer(hospitality.subject, check)).status).toBe(403);
    expect((await answer(PM, check)).status).toBe(403);
    expect(faultsOf(await answer(SA, check, { answer: "" }))).toEqual({ answer: "Say why" });
    expect((await answer(SA, { ...check, version: 1 })).status).toBe(409);
    const until = ahead(24);
    const res = await answer(SA, check, { until });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { exception, status } = await permit();
    expect(status).toBe("pending");
    expect(exception).toMatchObject({
      status: "allowed",
      until,
      answer: "The hotel confirmed the marshal",
      answeredBy: "Asha Admin",
    });
    expect(await readiness()).toBe("ready");
    expect(await told(hospitality.subject, "readiness.exception_answered")).toBe(1);
    const written = await auditsOf(day.suite, check.id);
    expect(written.map(({ action }) => action)).toContain("approve");
  });

  it("end when their time is up: the check is open again and those who see to it are told", async () => {
    const ended = day.suite.app.get(EndedExceptions);
    expect(await ended.run()).toBe(0);
    expect(await ended.run(new Date(ahead(25)))).toBeGreaterThanOrEqual(1);
    expect((await permit()).exception?.status).toBe("ended");
    expect(await readiness()).toBe("in_progress");
    expect(await told(PM, "readiness.exception_ended")).toBe(1);
    expect(await ended.run(new Date(ahead(25)))).toBe(0);
  });

  it("may be asked for again, refused, and taken back by a Super Admin", async () => {
    await ask(PM, await permit());
    const no = { isAllowed: false, answer: "The hotel has no marshal that evening" };
    expect((await answer(SA, await permit(), no)).status).toBe(200);
    expect((await permit()).exception?.status).toBe("refused");
    expect(await readiness()).toBe("in_progress");
    await ask(PM, await permit());
    expect((await at(hospitality.subject, "delete", await permit())).status).toBe(200);
    expect((await permit()).exception).toBeNull();
    await ask(PM, await permit());
    await answer(SA, await permit());
    expect((await at(PM, "delete", await permit())).status).toBe(403);
    expect((await at(SA, "delete", await permit())).status).toBe(200);
    expect(await readiness()).toBe("in_progress");
  });

  it("go once the check is done, and are not for one that needs none", async () => {
    await ask(PM, await permit());
    const { id: checkId, version } = await permit();
    await day.on(PM, "put", id, `/readiness/checks/${checkId}/status`, { status: "done", version });
    expect((await permit()).exception).toBeNull();
    const late = await ask(PM, await permit());
    expect(late.status).toBe(409);
    expect(messageOf(late)).toContain("done");
    const { version: now } = await permit();
    const path = `/readiness/checks/${checkId}`;
    await day.on(PM, "put", id, `${path}/status`, { status: "pending", version: now });
    await ask(PM, await permit());
    await day.on(SA, "patch", id, path, { isRequired: false });
    expect(await permit()).toMatchObject({ isRequired: false, exception: null });
    expect((await ask(PM, await permit())).status).toBe(409);
  });
});
