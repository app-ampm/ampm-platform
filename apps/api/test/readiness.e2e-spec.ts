import type { FunctionChecks, ReadinessCheck, WeddingReadiness } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const SA = "local:admin";
const TEMPLATE = "/admin/checklists/function-readiness";

type Method = Parameters<WeddingDaySuite["on"]>[1];

/** The checks before a function goes live (TW-74, AC-13.3, AC-29.4, D-401). */
describe("Readiness checks (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let creative: Login;
  let vendors: Login;
  let family: Login;
  let id: string;
  let sangeet: string;

  const at = (subject: string, method: Method, path = "", body?: object, projectId = id) =>
    day.on(subject, method, projectId, `/readiness${path}`, body);
  const mark = (subject: string, check: ReadinessCheck, body: object) =>
    at(subject, "put", `/checks/${check.id}/status`, { version: check.version, ...body });
  const first = (res: { body: { data: WeddingReadiness } }): FunctionChecks => {
    const [found] = res.body.data.functions;
    if (!found) throw new Error("no function");
    return found;
  };
  const one = async (title: string): Promise<ReadinessCheck> => {
    const found = (await day.checks(id)).find((check) => check.title === title);
    if (!found) throw new Error(`no check ${title}`);
    return found;
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Readiness");
    hospitality = await day.suite.staff("hl", "hospitality");
    creative = await day.suite.staff("cd", "creative");
    vendors = await day.suite.staff("vc", "vendor_coordinator");
    const made = await day.dayWedding("Checks", hospitality, creative, vendors);
    id = made.projectId;
    sangeet = made.functionId;
    family = await day.suite.family("bride", id);
  });
  afterAll(async () => day.suite.close());

  it("come from AMPM's own list, once, each due so long before its function", async () => {
    expect(first(await at(PM, "get"))).toMatchObject({ readiness: "not_started", checks: null });
    const [function_] = await day.startChecks(id);
    expect(function_?.checks).toHaveLength(10);
    const permit = await one("Fire permit");
    expect(permit).toMatchObject({ isRequired: true, status: "pending", owner: null, version: 1 });
    // Three days before 19:30 on the middle day, in India.
    expect(permit.dueAt).toMatch(/-11-18T14:00:00.000Z$/);
    expect((await one("Security sign-off")).owner).toEqual({ userId: null, name: "Hotel" });
    const again = await at(PM, "post", "", {});
    expect(first(again).checks).toHaveLength(10);
    expect((await at(PM, "post", "", { functionIds: [NOBODY] })).status).toBe(404);
    // One that moves takes its checks with it.
    await day.at(PM, "patch", id, `/${sangeet}`, { startTime: "18:30" });
    expect((await one("Fire permit")).dueAt).toMatch(/T13:00:00.000Z$/);
  });

  it("AC-13.3: make the function ready by themselves, and blocked while one is stuck", async () => {
    const made = await day.dayWedding("Ready");
    await day.startChecks(made.projectId);
    const readiness = async () => {
      const res = await day.at(PM, "get", made.projectId);
      return res.body.data.items[0].readinessStatus as string;
    };
    const [check, ...rest] = await day.checks(made.projectId);
    if (!check) throw new Error("no check");
    const path = `/readiness/checks/${check.id}/status`;
    const stuck = {
      status: "blocked",
      blockedReason: "The officer is ill",
      version: check.version,
    };
    expect((await day.on(PM, "put", made.projectId, path, stuck)).status).toBe(200);
    expect(await readiness()).toBe("blocked");
    expect(rest).toHaveLength(9);
    await day.finishChecks(made.projectId);
    expect(await readiness()).toBe("ready");
    const [again] = await day.checks(made.projectId);
    const open = { status: "pending", version: again?.version };
    await day.on(PM, "put", made.projectId, path, open);
    expect(await readiness()).toBe("in_progress");
  });

  it("are marked by all who work on them, with who and when it really was", async () => {
    const sound = await one("Sound check");
    const createdAt = new Date(Date.now() - 60 * 60_000);
    await day.suite.prisma.checklistItem.update({ where: { id: sound.id }, data: { createdAt } });
    const happenedAt = new Date(Date.now() - 20 * 60_000).toISOString();
    const res = await mark(day.rsvp.subject, sound, { status: "done", happenedAt });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(await one("Sound check")).toMatchObject({
      status: "done",
      doneAt: happenedAt,
      doneBy: "E2E-Readiness rsvp",
      version: 2,
    });
    // Sent twice, it is written once; on an older version it is refused.
    expect((await mark(PM, sound, { status: "done" })).status).toBe(200);
    expect((await one("Sound check")).version).toBe(2);
    expect((await mark(PM, sound, { status: "pending" })).status).toBe(409);
    const ahead = new Date(Date.now() + 60 * 60_000).toISOString();
    const decor = await one("Décor installed");
    await mark(vendors.subject, decor, { status: "done", happenedAt: ahead });
    expect(Date.parse((await one("Décor installed")).doneAt ?? "")).toBeLessThanOrEqual(Date.now());
    expect((await auditsOf(day.suite, sound.id)).map(({ action }) => action)).toEqual(["update"]);
  });

  it("say why they are stuck, and nothing where they are not", async () => {
    const permit = await one("Fire permit");
    expect(faultsOf(await mark(creative.subject, permit, { status: "blocked" }))).toEqual({
      blockedReason: "Say what it is stuck on",
    });
    const idle = { status: "done", blockedReason: "None" };
    expect(faultsOf(await mark(creative.subject, permit, idle))).toHaveProperty("blockedReason");
  });

  it("are added, changed and given out by whoever runs the wedding, and by hospitality", async () => {
    const owner = { userId: hospitality.userId };
    const body = { title: " Lamps lit ", owner, dueAt: "2031-01-01T10:00:00.000Z" };
    const path = `/functions/${sangeet}/checks`;
    const { people } = (await at(PM, "get")).body.data as WeddingReadiness;
    expect(people.map(({ id: userId }) => userId)).toContain(hospitality.userId);
    expect((await at(hospitality.subject, "post", path, body)).status).toBe(201);
    const lamps = await one("Lamps lit");
    expect(lamps).toMatchObject({ isRequired: true, dueAt: body.dueAt, owner });
    for (const { subject } of [creative, vendors, day.rsvp]) {
      expect((await at(subject, "post", path, body)).status, subject).toBe(403);
      expect((await at(subject, "patch", `/checks/${lamps.id}`, { title: "x" })).status).toBe(403);
      expect(((await at(subject, "get")).body.data as WeddingReadiness).people).toEqual([]);
    }
    const stranger = { owner: { userId: NOBODY } };
    expect(faultsOf(await at(PM, "patch", `/checks/${lamps.id}`, stranger))).toHaveProperty(
      "owner",
    );
    await at(PM, "patch", `/checks/${lamps.id}`, { owner: { name: "Hotel" }, dueAt: null });
    expect(await one("Lamps lit")).toMatchObject({
      owner: { userId: null, name: "Hotel" },
      dueAt: null,
    });
  });

  it("AC-13.1: a required one is let go by a Super Admin alone, and never left out", async () => {
    const lamps = await one("Lamps lit");
    const path = `/checks/${lamps.id}`;
    expect((await at(PM, "patch", path, { isRequired: false })).status).toBe(403);
    expect((await at(PM, "delete", path)).status).toBe(403);
    const leftOut = await mark(SA, lamps, { status: "not_applicable" });
    expect(leftOut.status).toBe(409);
    expect(messageOf(leftOut)).toContain("Ask for an exception");
    expect((await at(SA, "patch", path, { isRequired: false })).status).toBe(200);
    const optional = await one("Lamps lit");
    // Those who only tick checks do not say which of them apply.
    expect((await mark(vendors.subject, optional, { status: "not_applicable" })).status).toBe(403);
    expect((await mark(PM, optional, { status: "not_applicable" })).status).toBe(200);
    expect((await at(PM, "patch", path, { isRequired: true })).status).toBe(409);
    expect((await at(PM, "delete", path)).status).toBe(200);
    expect((await day.checks(id)).map(({ title }) => title)).not.toContain("Lamps lit");
  });

  it("AC-29.4: join what is late, for those who read them", async () => {
    const past = new Date(Date.now() - 60 * 60_000).toISOString();
    const permit = await one("Fire permit");
    await at(PM, "patch", `/checks/${permit.id}`, { dueAt: past });
    const late = (await day.on(PM, "get", id, "/late")).body.data;
    expect(late.checks).toEqual({
      count: 1,
      oldest: { title: "Fire permit", function: "Sangeet", dueAt: past },
    });
    const everywhere = (await day.suite.call(PM, "get", "/projects-admin/late")).body.data.items;
    const mine = everywhere.find((each: { wedding: { id: string } }) => each.wedding.id === id);
    expect(mine.checks.count).toBe(1);
    // Finance opens every wedding, and reads no check.
    expect((await day.on("local:fa", "get", id, "/late")).body.data.checks).toBeNull();
    await mark(PM, await one("Fire permit"), { status: "done" });
    expect((await day.on(PM, "get", id, "/late")).body.data.checks).toBeNull();
  });

  it("are nobody else's to read: not the family's, nor another wedding's team", async () => {
    const other = await day.dayWedding("Elsewhere");
    expect((await at(hospitality.subject, "get", "", undefined, other.projectId)).status).toBe(404);
    expect((await at(family.subject, "get")).status).toBe(404);
    for (const subject of ["local:fa", "local:ht"]) {
      expect((await at(subject, "get")).status, subject).toBe(404);
    }
    // A check of one wedding is not reached through another.
    const permit = await one("Fire permit");
    const path = `/checks/${permit.id}`;
    expect((await at(PM, "patch", path, { title: "x" }, other.projectId)).status).toBe(404);
  });

  it("follow the list in Settings, which only a Super Admin changes", async () => {
    const { items } = (await day.suite.call(SA, "get", TEMPLATE)).body.data;
    expect(items).toHaveLength(10);
    const lamps = { title: "Lamps lit", isRequired: false, ownerName: null, minutesBefore: 30 };
    const put = (subject: string, sent: object[]) =>
      day.suite.call(subject, "put", TEMPLATE, { items: sent });
    expect((await put(PM, [lamps])).status).toBe(404);
    expect((await put("local:fa", [lamps])).status).toBe(403);
    expect((await put(SA, [lamps, { ...lamps, title: "lamps LIT" }])).status).toBe(400);
    expect((await put(SA, [...items, lamps])).status).toBe(200);
    const made = await day.dayWedding("After the change");
    const [function_] = await day.startChecks(made.projectId);
    expect(function_?.checks).toHaveLength(11);
    expect(await day.checks(id)).toHaveLength(10);
    expect((await put(SA, items)).status).toBe(200);
  });

  it("AC-07.4: a cancelled function keeps all that was made for it, and is ready for nothing", async () => {
    const { projectId, functionId } = await day.dayWedding("Called off");
    const { prisma } = day.suite;
    const { id: categoryId } = await prisma.budgetCategory.findUniqueOrThrow({
      where: { categoryKey: "decor" },
    });
    const line = { categoryId, title: "Stage", functionId };
    const lines = `${WEDDINGS}/${projectId}/budget/lines`;
    expect((await day.suite.call(PM, "post", lines, line)).status).toBe(201);
    const option = await day.vendorOn(projectId, "Called Off Sound");
    await prisma.vendorAssignment.update({ where: { id: option }, data: { functionId } });
    await day.household(projectId, { guests: [{ firstName: "Asha", functionIds: [functionId] }] });
    await day.startChecks(projectId);
    const kept = async () => {
      const where = { functionId };
      return {
        lines: await prisma.budgetLine.count({ where: { ...where, deletedAt: null } }),
        vendors: await prisma.vendorAssignment.count({ where }),
        guests: await prisma.guestFunctionAttendance.count({ where }),
      };
    };
    const before = await kept();
    expect(before).toEqual({ lines: 1, vendors: 1, guests: 1 });
    expect((await day.at(SA, "post", projectId, `/${functionId}/cancel`)).status).toBe(200);
    expect(await kept()).toEqual(before);
    const page: WeddingReadiness = (await at(PM, "get", "", undefined, projectId)).body.data;
    expect(page.functions).toEqual([]);
  });

  it("are not there at all while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect((await at(PM, "get")).status).toBe(404);
    expect((await day.suite.call(SA, "get", TEMPLATE)).status).toBe(404);
    expect((await day.on(PM, "get", id, "/late")).body.data).not.toHaveProperty("checks");
    const features = async () => (await day.suite.call(PM, "get", "/me")).body.data.features;
    expect(await features()).not.toContain("wedding_day");
    await day.weddingDay(true);
    expect(await features()).toContain("wedding_day");
  });
});
