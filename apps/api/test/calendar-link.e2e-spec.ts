import { addDays, indiaDay } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AuthTokenService } from "../src/identity/auth-token.service.js";
import { auditsOf, startFunctions, type FunctionsSuite } from "./functions-suite.js";
import type { Login } from "./weddings-suite.js";

const LINK = "/projects-admin/calendar/link";
const SOON = addDays(indiaDay(new Date()), 40);
const NO_LINK = { madeAt: null };

/** The private link that puts a person's calendar on their own phone (TW-02, architecture §10, D-341). */
describe("A person's calendar link (e2e)", () => {
  let functions: FunctionsSuite;
  let meera: Login;

  const call: FunctionsSuite["suite"]["call"] = (...sent) => functions.suite.call(...sent);
  const get = (path: string) => request(functions.suite.app.getHttpServer()).get(path);
  const make = async (who = meera.subject): Promise<{ path: string; madeAt: string }> => {
    const res = await call(who, "post", LINK);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data;
  };
  const read = async (who = meera.subject) => (await call(who, "get", LINK)).body.data;
  const tokens = () =>
    functions.suite.prisma.authToken.findMany({
      where: { userId: meera.userId, purpose: "calendar_feed" },
      orderBy: { createdAt: "asc" },
    });
  const newest = async () => {
    const token = (await tokens()).at(-1);
    if (!token) throw new Error("no link was made");
    return token;
  };

  beforeAll(async () => {
    functions = await startFunctions("E2E-CalendarLink");
    const days = { dateFrom: SOON, dateTo: SOON };
    const id = await functions.wedding("Kapoor", days);
    await functions.wedding("Mehta", days);
    await functions.add(id, { functionDate: SOON, startTime: "19:30", dressCode: "Festive" });
    meera = await functions.suite.staff("cal-pm", "project_manager", id);
    const task = { projectId: id, dueDate: SOON };
    const own = { ...task, title: "Book the tasting", ownerUserId: meera.userId };
    const ownerUserId = await functions.suite.userId("local:pm");
    for (const body of [own, { ...task, title: "Ring the caterer", ownerUserId }]) {
      expect((await call("local:admin", "post", "/tasks", body)).status).toBe(201);
    }
  });
  afterAll(async () => functions.suite.close());

  it("is made once, and answers any phone with that person's calendar, titles and times only", async () => {
    expect(await read()).toEqual(NO_LINK);
    const { path, madeAt } = await make();
    expect(path).toMatch(/^\/calendar-feeds\/cal_[A-Za-z0-9_-]{43}\.ics$/);
    expect(await read()).toEqual({ madeAt });
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers).toMatchObject({
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, no-store",
    });
    const text = res.text.replaceAll("\r\n ", "");
    const titles = text.split("\r\n").filter((line) => line.startsWith("SUMMARY:"));
    expect(titles).toEqual([
      "SUMMARY:Due: Book the tasting\\, E2E-CalendarLink Kapoor",
      "SUMMARY:Sangeet\\, E2E-CalendarLink Kapoor",
    ]);
    expect(text).not.toMatch(/Mehta|caterer|Festive|LOCATION|DESCRIPTION/);
  });

  it("is kept by its hash alone, and written down without its secret", async () => {
    const { path } = await make();
    const secret = path.slice("/calendar-feeds/".length, -".ics".length);
    const token = await newest();
    expect(JSON.stringify(token)).not.toContain(secret);
    const written = await auditsOf(functions.suite, token.id);
    expect(written).toMatchObject([
      { action: "create", afterJson: { purpose: "calendar_feed", userId: meera.userId } },
    ]);
    expect(JSON.stringify(written)).not.toContain(secret);
  });

  it("stops working when another is made, even two at once, and when it is ended", async () => {
    const first = await make();
    const both = await Promise.all([make(), make()]);
    expect((await get(first.path)).status).toBe(404);
    const answers = await Promise.all(both.map(async ({ path }) => (await get(path)).status));
    expect(answers.sort()).toEqual([200, 404]);
    const live = (await tokens()).filter(({ usedAt }) => usedAt === null);
    expect(live).toHaveLength(1);
    expect((await call(meera.subject, "delete", LINK)).body.data).toEqual(NO_LINK);
    expect(await read()).toEqual(NO_LINK);
    for (const { path } of both) expect((await get(path)).status).toBe(404);
    const [, ended] = await auditsOf(functions.suite, live[0]?.id ?? "");
    expect(ended).toMatchObject({ action: "delete" });
    // With none left to end, there is nothing to write.
    expect((await call(meera.subject, "delete", LINK)).status).toBe(200);
  });

  it("lives on while a phone asks for it, and ends when none has for ninety days", async () => {
    const { prisma } = functions.suite;
    const { path } = await make();
    const { id, expiresAt } = await newest();
    await get(path);
    expect((await newest()).expiresAt).toEqual(expiresAt); // Asked for today already.
    const soon = new Date(Date.now() + 60 * 60 * 1000);
    await prisma.authToken.update({ where: { id }, data: { expiresAt: soon } });
    expect((await get(path)).status).toBe(200);
    const kept = (await newest()).expiresAt.getTime() - Date.now();
    expect(kept / (24 * 60 * 60 * 1000)).toBeCloseTo(90, 1);
    const past = new Date(Date.now() - 1_000);
    await prisma.authToken.update({ where: { id }, data: { expiresAt: past } });
    expect((await get(path)).status).toBe(404);
    expect(await read()).toEqual(NO_LINK);
  });

  it("ends with a reset of the person's sign-in, and opens nothing once they have left", async () => {
    const { prisma, app } = functions.suite;
    const { path } = await make();
    const where = { id: meera.userId };
    await prisma.user.update({ where, data: { status: "disabled" } });
    expect((await get(path)).status).toBe(404);
    await prisma.user.update({ where, data: { status: "active" } });
    expect((await get(path)).status).toBe(200);
    await prisma.$transaction((tx) =>
      app.get(AuthTokenService).retireSignInTokens(meera.userId, tx),
    );
    expect((await get(path)).status).toBe(404);
  });

  it("is a page that isn't there for a made-up address, a family, and while weddings are off", async () => {
    const { path } = await make();
    expect((await get(`/calendar-feeds/cal_${"A".repeat(43)}.ics`)).status).toBe(404);
    expect((await get("/calendar-feeds/anything.ics")).status).toBeGreaterThanOrEqual(400);
    const { subject } = await functions.suite.family("cal-aunt");
    for (const method of ["get", "post", "delete"] as const) {
      expect((await call(subject, method, LINK)).status).toBe(404);
    }
    await functions.suite.switchTo(false);
    expect((await get(path)).status).toBe(404);
    expect((await call(meera.subject, "get", LINK)).status).toBe(404);
    await functions.suite.switchTo(true);
  });
});
