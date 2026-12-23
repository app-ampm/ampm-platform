import type { CalendarEntry, CalendarKind } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PM, SA, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { LAKE } from "./functions-suite.js";
import { WEDDINGS, YEAR } from "./weddings-suite.js";

const at = (day: number) => `${YEAR}-11-${String(day).padStart(2, "0")}`;
const stored = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** The team's calendar (TW-02, D-341): each part for the roles that read it, of the weddings they open. */
describe("The team's calendar (e2e)", () => {
  let designs: DesignsSuite;
  let kapoor: string;
  let other: string;
  let requestId: string;
  /** Finance of the suite's own, so that what they do on no wedding goes with them. */
  let fa: string;

  const days = (from: string, to: string) => `/projects-admin/calendar?from=${from}&to=${to}`;
  const call: DesignsSuite["functions"]["suite"]["call"] = (...sent) =>
    designs.functions.suite.call(...sent);
  /** What is on in November to this person, of this suite's making among whatever else the database holds. */
  const on = async (subject: string, from = at(1), to = at(30)): Promise<CalendarEntry[]> => {
    const { entries } = await designs.ok(call(subject, "get", days(from, to)));
    const ours = (name: string | undefined) => name?.startsWith("E2E-TeamCalendar") ?? false;
    return (entries as CalendarEntry[]).filter(
      (entry) => ours(entry.wedding?.name) || ours(entry.title) || entry.id === visits["loose"],
    );
  };
  const kinds = async (subject: string) =>
    [...new Set((await on(subject)).map(({ kind }) => kind))].sort() as CalendarKind[];
  const visits: Record<string, string> = {};
  const visit = async (name: string, enquiryId: string, when: string, status = "confirmed") => {
    const { prisma } = designs.functions.suite;
    const { hotelId } = designs.functions.venue(LAKE);
    const data = { enquiryId, hotelId, scheduledAt: new Date(when), status: status as "confirmed" };
    visits[name] = (await prisma.siteVisit.create({ data, select: { id: true } })).id;
  };
  const task = async (title: string, projectId: string | null, owner = PM, extra = {}) => {
    const ownerUserId = await designs.functions.suite.userId(owner);
    const body = { title: `E2E-TeamCalendar ${title}`, projectId, ownerUserId, dueDate: at(10) };
    return designs.ok(call(SA, "post", "/tasks", { ...body, ...extra }));
  };

  beforeAll(async () => {
    designs = await startDesigns("E2E-TeamCalendar");
    const { functions } = designs;
    const { suite } = functions;
    fa = (await suite.staff("cal-fa", "finance")).subject;
    kapoor = await designs.wedding("Kapoor");
    other = await functions.wedding("Mehta", { dateFrom: at(5), dateTo: at(5) });
    await functions.add(kapoor, { startTime: "19:30", endTime: "01:00" });
    const { id: dropped } = await functions.add(kapoor, { name: "Haldi", functionDate: at(20) });
    await designs.ok(functions.at(PM, "post", kapoor, `/${dropped}/cancel`, { reason: "No time" }));
    await task("Book the tasting", kapoor, PM, { dueTime: "11:00" });
    await task("File the bills", null, fa);
    const milestone = { name: "The second part", amount: { minor: 900, currency: "INR" } };
    const payments = `${WEDDINGS}/${kapoor}/payments/milestones`;
    await designs.ok(call(fa, "post", payments, { ...milestone, dueDate: at(12) }));
    await designs.approver("cal-family", kapoor);
    await designs.shown(kapoor, "The mandap");
    const moved = { answerBy: stored(at(14)) };
    await suite.prisma.approval.updateMany({ where: { projectId: kapoor }, data: moved });
    requestId = await suite.enquiry(suite.accountId, LAKE);
    await suite.prisma.hotelEnquiry.update({
      where: { id: requestId },
      data: { projectId: kapoor },
    });
    const loose = await suite.enquiry(suite.otherAccountId, LAKE);
    // Half past midnight in India is still the evening before in the database.
    await visit("kapoor", requestId, `${at(8)}T19:00:00.000Z`, "proposed");
    await visit("loose", loose, `${at(3)}T05:30:00.000Z`);
    await visit("called off", requestId, `${at(4)}T05:30:00.000Z`, "cancelled");
  });
  afterAll(async () => designs.functions.suite.close());

  it("has what is on and what is due, day by day, each with what opens it", async () => {
    const found = (await on(SA)).map(({ kind, day, time, title }) => [
      `${day.slice(8)} ${time ?? "--:--"} ${kind}`,
      title.replace("E2E-TeamCalendar ", ""),
    ]);
    const hotel = expect.any(String);
    expect(found).toEqual([
      ["03 11:00 visit", hotel],
      ["05 --:-- wedding", "Mehta"],
      ["09 00:30 visit", hotel],
      ["10 --:-- task", "File the bills"],
      ["10 11:00 task", "Book the tasting"],
      ["12 --:-- payment", "The second part"],
      ["14 --:-- answer", "The mandap"],
      ["20 --:-- wedding", "Kapoor"],
      ["21 19:30 function", "Sangeet"],
      ["22 --:-- wedding", "Kapoor"],
    ]);
    const wedding = { id: kapoor, name: "E2E-TeamCalendar Kapoor" };
    const entries = await on(PM);
    const only = (kind: CalendarKind) => entries.filter((entry) => entry.kind === kind);
    const event = { until: "01:00", typeKey: "sangeet", isConfirmed: false, isMine: true, wedding };
    expect(only("function")).toEqual([expect.objectContaining(event)]);
    const theirs = { enquiryId: requestId, client: "E2E-TeamCalendar Sharma", isConfirmed: false };
    expect(only("visit")).toEqual([expect.objectContaining({ ...theirs, isMine: true, wedding })]);
    expect(JSON.stringify(entries)).not.toMatch(/amount|minor/);
  });

  it("shows each role only the parts it reads, of the weddings it opens", async () => {
    const { suite } = designs.functions;
    const team = ["answer", "function", "payment", "task", "visit", "wedding"];
    expect(await kinds(SA)).toEqual(team);
    expect(await kinds(PM)).toEqual(team);
    // Finance and Sales read every wedding, no family's answers, and of the tasks their own alone.
    expect(await kinds(fa)).toEqual(["function", "payment", "task", "wedding"]);
    expect(await kinds("local:sm")).not.toContain("task");
    const coordinator = await suite.staff("cal-vc", "vendor_coordinator", kapoor);
    const seen = await on(coordinator.subject);
    expect(new Set(seen.map(({ wedding }) => wedding?.id))).toEqual(new Set([kapoor]));
    expect(seen.map(({ kind }) => kind)).not.toContain("payment");
    expect(seen.map(({ kind }) => kind)).not.toContain("visit");
  });

  it("says which are the reader's own: their tasks, and what is of a wedding they are on", async () => {
    const mine = async (subject: string) =>
      (await on(subject)).filter(({ isMine }) => isMine).map(({ kind }) => kind);
    expect(await mine(fa)).toEqual(["task"]);
    expect(await mine(SA)).toEqual([]);
    expect(await mine(PM)).toContain("function");
  });

  it("has nothing of a wedding the reader isn't on, and is no page for a family", async () => {
    const { suite } = designs.functions;
    const manager = await suite.staff("cal-pm", "project_manager", other);
    expect((await on(manager.subject)).map(({ title }) => title)).toEqual([
      "E2E-TeamCalendar Mehta",
    ]);
    const family = await suite.family("cal-uncle", kapoor);
    expect((await call(family.subject, "get", days(at(1), at(30)))).status).toBe(404);
  });

  it("answers for the days asked about, and for no more than a month's weeks", async () => {
    expect((await on(SA, at(21), at(21))).map(({ kind }) => kind)).toEqual(["function"]);
    for (const [from, to] of [
      [at(1), `${YEAR}-12-13`],
      [at(2), at(1)],
      ["2027-02-30", "2027-03-01"],
    ] as const) {
      expect((await call(SA, "get", days(from, to))).status, `${from} to ${to}`).toBe(400);
    }
  });

  it("drops a wedding on hold with all of its own, and keeps the days of one that is over", async () => {
    const { prisma } = designs.functions.suite;
    const hold = { reason: "The family asked for a month" };
    await designs.ok(call(PM, "post", `${WEDDINGS}/${kapoor}/hold`, hold));
    const kept = (await on(SA)).map(({ kind, wedding }) => [kind, wedding?.id]);
    expect(kept).toEqual([
      ["visit", undefined],
      ["wedding", other],
      ["task", undefined],
    ]);
    await designs.ok(call(PM, "post", `${WEDDINGS}/${kapoor}/resume`));
    const status = async (value: "closed" | "planning") =>
      prisma.weddingProject.update({ where: { id: kapoor }, data: { status: value } });
    await status("closed");
    const over = (await on(SA)).filter(({ wedding }) => wedding?.id === kapoor);
    expect(over.map(({ kind }) => kind)).toEqual(["visit", "wedding", "function", "wedding"]);
    await status("planning");
  });

  it("is not there while weddings are switched off", async () => {
    await designs.functions.suite.switchTo(false);
    expect((await call(SA, "get", days(at(1), at(30)))).status).toBe(404);
    await designs.functions.suite.switchTo(true);
  });
});
