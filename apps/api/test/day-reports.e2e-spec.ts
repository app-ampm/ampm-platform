import {
  isClosingSettled,
  type ClosingFinanceReport,
  type ClosingReport,
  type FunctionReport,
  type FunctionReportRow,
  type ReportFile,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startClosing, type ClosingSuite } from "./closing-suite.js";
import { NOBODY } from "./functions-suite.js";
import { incidentsOf } from "./incidents-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const REPORTS = "/projects-admin/reports";
/** Eight in the evening in India is half past two in the afternoon by UTC; this is 25 minutes after it. */
const LATE = new Date(`${YEAR}-11-20T14:55:00.000Z`);

/** How functions are run, and what is still open on a wedding (TW-83, §5.16, AC-30.1 to AC-30.3, D-430). */
describe("The reports on running and closing weddings (e2e)", () => {
  let closing: ClosingSuite;
  let manager: Login;
  let vendors: Login;
  let creative: Login;
  let mine: string;
  let far: string;
  let over: string;
  let haldi: string;
  let sangeet: string;
  const call = (subject: string, path: string) => closing.day.suite.call(subject, "get", path);
  const get = (subject: string, report: string, query = "") =>
    call(subject, `${REPORTS}/${report}${query}`);
  async function report<Report>(subject: string, name: string, query = ""): Promise<Report> {
    const res = await get(subject, name, query);
    expect(res.status, `${subject} ${name}${query}`).toBe(200);
    return res.body.data as Report;
  }
  const functionOf = async (id: string): Promise<FunctionReportRow | undefined> =>
    (await report<FunctionReport>(manager.subject, "functions", `?projectId=${mine}`)).items.find(
      (row) => row.id === id,
    );

  beforeAll(async () => {
    closing = await startClosing("E2E-DayReport");
    const { day } = closing;
    const { suite } = day;
    manager = await suite.staff("manager", "project_manager");
    vendors = await suite.staff("vendors", "vendor_coordinator");
    creative = await suite.staff("creative", "creative");
    mine = await day.guestWedding("Mine", closing.hanna, manager, vendors, creative);
    far = await day.guestWedding("Far");
    over = await closing.over("Over");
    haldi = (
      await day.add(mine, { name: "Haldi", functionDate: `${YEAR}-11-20`, startTime: "20:00" })
    ).id;
    sangeet = (await day.add(mine, { name: "Sangeet", functionDate: `${YEAR}-11-21` })).id;
    const gone = (await day.add(mine, { name: "Dropped", functionDate: `${YEAR}-11-22` })).id;
    await suite.prisma.weddingFunction.update({
      where: { id: gone },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
  });
  afterAll(() => closing.day.suite.close());

  it("AC-30.1: counts a function's checks and cues, and says what the crew was sent", async () => {
    expect(await functionOf(haldi)).toMatchObject({
      name: "Haldi",
      wedding: { id: mine },
      startTime: "20:00",
      checks: { total: 0, met: 0, stuck: 0 },
      cues: { total: 0, done: 0, skipped: 0 },
      sent: null,
      minutesLate: null,
    });
    await closing.day.suite.prisma.weddingFunction.update({
      where: { id: haldi },
      data: { status: "confirmed", readinessStatus: "live", wentLiveAt: LATE },
    });
    expect(await functionOf(haldi)).toMatchObject({ readiness: "live", minutesLate: 25 });
    const { items, summary } = await report<FunctionReport>(
      manager.subject,
      "functions",
      `?projectId=${mine}`,
    );
    // One that was called off is in neither the rows nor the sums.
    expect(items.map(({ id }) => id)).toEqual([haldi, sangeet]);
    expect(summary).toEqual({
      functions: 2,
      toCome: 1,
      ready: 0,
      stuck: 0,
      unsent: 1,
      begun: 1,
      late: 1,
    });
  });

  it("counts what is checked and written, and says when the crew's sheet is behind", async () => {
    const { on, startChecks, suite } = closing.day;
    const lists = await startChecks(mine);
    const checks = lists.find(({ function: { id } }) => id === sangeet)?.checks ?? [];
    const required = checks.filter(({ isRequired }) => isRequired);
    for (const [at, change] of [
      { status: "done" },
      { status: "blocked", blockedReason: "The generator is late" },
    ].entries()) {
      const { id, version } = required[at] ?? { id: "", version: 0 };
      const path = `/readiness/checks/${id}/status`;
      const res = await on("local:pm", "put", mine, path, { ...change, version });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
    }
    expect((await functionOf(sangeet))?.checks).toEqual({
      total: required.length,
      met: 1,
      stuck: 1,
    });

    const cue = {
      functionId: sangeet,
      title: "Doors open",
      startsAt: `${YEAR}-11-21T14:00:00.000Z`,
    };
    const rest = { endsAt: null, notes: null, caller: null, vendorOptionId: null };
    const made = await on("local:pm", "post", mine, "/run-of-show/cues", { ...cue, ...rest });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const sent = await on(
      "local:pm",
      "post",
      mine,
      `/run-of-show/functions/${sangeet}/versions`,
      {},
    );
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    expect(await functionOf(sangeet)).toMatchObject({
      cues: { total: 1, done: 0, skipped: 0 },
      sent: { version: 1, isBehind: false },
    });
    await suite.prisma.runOfShowItem.updateMany({
      where: { functionId: sangeet },
      data: { cue: "Doors open at the garden gate" },
    });
    expect((await functionOf(sangeet))?.sent).toMatchObject({ version: 1, isBehind: true });
  });

  it("is read a page at a time, and of one's own weddings alone", async () => {
    const first = await report<FunctionReport>(vendors.subject, "functions", "?limit=1");
    expect(first).toMatchObject({ items: [{ id: haldi }], nextCursor: haldi });
    const next = await report<FunctionReport>(
      vendors.subject,
      "functions",
      `?limit=1&cursor=${haldi}`,
    );
    expect(next).toMatchObject({ items: [{ id: sangeet }], nextCursor: null });
    for (const wedding of [far, NOBODY]) {
      for (const name of ["functions", "closing"]) {
        expect((await get(manager.subject, name, `?projectId=${wedding}`)).status).toBe(404);
      }
    }
  });

  it("AC-30.2: each is run and kept by the roles §5.16 names", async () => {
    const statusOf = async (subject: string, name: string) => [
      (await get(subject, name)).status,
      (await get(subject, `${name}/export`)).status,
    ];
    const both = [200, 200];
    const read = [200, 404];
    const none = [404, 404];
    // Finance reads every wedding, so it is told that the file isn't its to take.
    const readsAll = [200, 403];
    for (const [subject, functions, open] of [
      ["local:admin", both, both],
      [manager.subject, both, both],
      [closing.hanna.subject, read, none],
      [vendors.subject, read, none],
      ["local:fa", none, readsAll],
      [creative.subject, none, none],
      ["local:ht", none, none],
      ["local:client", none, none],
    ] as const) {
      expect(await statusOf(subject, "functions"), `${subject} functions`).toEqual(functions);
      expect(await statusOf(subject, "closing"), `${subject} closing`).toEqual(open);
    }
  });

  it("says what is left of a wedding that is being closed, and nothing of one that isn't", async () => {
    const { items: toSettle } = await closing.list("local:admin", over);
    const left = toSettle.filter((item) => !isClosingSettled(item)).length;
    const { items, summary } = await report<ClosingFinanceReport>(
      "local:admin",
      "closing",
      `?projectId=${over}`,
    );
    expect(items).toMatchObject([
      { closing: { left, closedOn: null }, account: "draft", left: null },
    ]);
    expect(summary).toMatchObject({ weddings: 1, withOpen: 1, closing: 1, accountsToApprove: 1 });
    const other = await report<ClosingReport>(manager.subject, "closing", `?projectId=${mine}`);
    expect(other.items).toMatchObject([{ closing: null, incidents: { open: 0 }, lateTasks: 0 }]);
    expect(other.summary).toMatchObject({ withOpen: 0, closing: 0, accountsToApprove: 0 });
  });

  it("counts the incidents still to fix, the serious ones apart", async () => {
    const { report: tell, move } = incidentsOf(closing.day, {
      projectId: mine,
      functionId: sangeet,
    });
    await tell({ title: "The stage lights are out", severity: "high" });
    const fixed = await tell({ title: "A chair is broken", severity: "low" });
    expect((await move("local:pm", fixed, "resolved", { text: "Swapped" })).status).toBe(200);
    const { items, summary } = await report<ClosingReport>(
      manager.subject,
      "closing",
      `?projectId=${mine}`,
    );
    expect(items[0]?.incidents).toEqual({ open: 1, serious: 1, fixed: 1 });
    expect(summary).toMatchObject({ withOpen: 1, openIncidents: 1, seriousIncidents: 1 });
  });

  it("AC-30.3: tells Finance and the Super Admin alone what a wedding left, and notes the look", async () => {
    const { prisma } = closing.day.suite;
    await prisma.projectMember.create({
      data: {
        projectId: over,
        userId: manager.userId,
        projectRole: "staff",
        status: "active",
      },
    });
    await closing.approveAccount(over);
    const looks = () =>
      prisma.auditEvent.count({
        where: { entityType: "report", action: "restricted_read", projectId: over },
      });
    const before = await looks();
    const query = `?projectId=${over}`;
    for (const subject of ["local:fa", "local:admin"]) {
      const { items, summary } = await report<ClosingFinanceReport>(subject, "closing", query);
      expect(items[0]).toMatchObject({ account: "approved" });
      expect(items[0]?.left?.margin).toBeDefined();
      expect(summary.left).toEqual(items[0]?.left);
    }
    expect(await looks()).toBe(before + 2);
    const team = await get(manager.subject, "closing", query);
    expect(team.body.data.items[0]).toMatchObject({ account: "approved" });
    expect(JSON.stringify(team.body)).not.toMatch(/margin|"cost"|"left":(null|\{)/);
    expect(await looks()).toBe(before + 2);
  });

  it("AC-30.3: leaves as a file with the margin for a Super Admin, and without it for the rest", async () => {
    const query = `/export?projectId=${over}`;
    const admin: ReportFile = (await get("local:admin", `closing${query}`)).body.data;
    expect(admin.csv.split("\r\n")[0]).toMatch(/Final account,Billed \(INR\),Cost \(INR\),Margin/);
    const team: ReportFile = (await get(manager.subject, `closing${query}`)).body.data;
    expect(team.csv.split("\r\n")[0]).toMatch(/Final account$/);
    expect(team).toMatchObject({ rowCount: 1 });
    const crew: ReportFile = (await get(manager.subject, `functions/export?projectId=${mine}`)).body
      .data;
    expect(crew.csv).not.toMatch(/Doors open/);
    expect(crew.rowCount).toBe(2);
    const note = await closing.day.suite.prisma.auditEvent.findFirst({
      where: { entityType: "report", action: "export", actorUserId: manager.userId },
      orderBy: { id: "desc" },
      select: { projectId: true, afterJson: true },
    });
    expect(note).toMatchObject({
      projectId: mine,
      afterJson: { report: "functions", rowCount: 2 },
    });
  });

  it("is not there while the wedding day is switched off, though the other reports are", async () => {
    const { suite, weddingDay } = closing.day;
    await weddingDay(false);
    for (const name of ["functions", "closing"]) {
      expect((await get("local:admin", name)).status).toBe(404);
      expect((await get("local:admin", `${name}/export`)).status).toBe(404);
    }
    expect((await suite.call("local:admin", "get", `${REPORTS}/weddings`)).status).toBe(200);
    await weddingDay(true);
  });
});
