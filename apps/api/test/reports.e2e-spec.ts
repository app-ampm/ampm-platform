import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { NOBODY } from "./functions-suite.js";
import {
  askedOfHotels,
  dayIn,
  REPORT_NAMES,
  startReports,
  type ReportsSuite,
} from "./reports-suite.js";

/** The reports over the weddings (TW-83, §5.16, AC-30.1, AC-30.2, D-342): each figure, and who reads whose. */
describe("The reports (e2e)", () => {
  let reports: ReportsSuite;
  const read = async (subject: string, report: string, query?: string) =>
    reports.ok(reports.get(subject, report, query));

  beforeAll(async () => {
    reports = await startReports("E2E-Reports");
  }, 60_000);
  afterAll(async () => reports.suite.close());

  it("says how each wedding is coming along: what is open, late, done and due next", async () => {
    const { own, soon } = reports;
    const { items, summary, nextCursor, truncated } = await read(own.subject, "weddings");
    expect(items).toEqual([
      {
        wedding: expect.objectContaining({ id: soon, status: "setup", dateFrom: dayIn(20) }),
        lead: expect.any(String),
        tasks: { open: 3, late: 1, done: 1 },
        answers: { waiting: 1, late: 1, given: 2 },
        next: { kind: "task", title: "Ring the caterer", day: dayIn(3) },
      },
    ]);
    const sums = { weddings: 1, withLate: 1, lateTasks: 1, waitingAnswers: 1, lateAnswers: 1 };
    expect(summary).toEqual(sums);
    expect([nextCursor, truncated]).toEqual([null, false]);
  });

  it("counts nothing late on a wedding that rests, which its own page does not either", async () => {
    const { far, ok, suite } = reports;
    const one = async () => (await read(PM, "weddings", `projectId=${far}`)).items[0];
    expect(await one()).toMatchObject({ tasks: { open: 1, late: 1 }, next: null });
    const place = `/projects-admin/weddings/${far}`;
    await ok(suite.call(PM, "post", `${place}/hold`, { reason: "The family asked for a month" }));
    expect(await one()).toMatchObject({ tasks: { open: 1, late: 0 } });
    await ok(suite.call(PM, "post", `${place}/resume`));
  });

  it("lists what a family was asked, by where it stands, and how long they take", async () => {
    const { own } = reports;
    const all = await read(own.subject, "answers");
    const sums = { waiting: 1, late: 1, approved: 2, changesAsked: 0, declined: 0 };
    expect(all.summary).toEqual({ ...sums, inTime: 2, usualDays: 2 });
    const titles = async (state: string) => {
      const { items, summary } = await read(own.subject, "answers", `state=${state}`);
      expect(summary).toEqual(all.summary);
      return items.map(({ title }: { title: string }) => title).sort();
    };
    expect(await titles("all")).toEqual(["Flowers", "Music", "Tent"]);
    expect(await titles("answered")).toEqual(["Flowers", "Music"]);
    expect(await titles("waiting")).toEqual(["Tent"]);
    expect(await titles("late")).toEqual(["Tent"]);
    const flowers = all.items.find(({ title }: { title: string }) => title === "Flowers");
    expect(flowers).toMatchObject({ status: "approved", daysTaken: 3, isLate: false });
  });

  it("adds up what a family pays as the budget's own page does, and holds no cost", async () => {
    const { own, soon, ok, suite } = reports;
    const { items, summary } = await read(own.subject, "budgets");
    const figures = {
      planned: inr(180_000),
      approved: inr(170_000),
      overPlan: inr(20_000),
      received: inr(25_000),
      late: inr(70_000),
    };
    expect(items).toEqual([
      { wedding: expect.objectContaining({ id: soon }), lines: 3, approvedLines: 2, ...figures },
    ]);
    expect(summary).toEqual({ weddings: 1, ...figures });
    const { total } = await ok(suite.call(SA, "get", `/projects-admin/weddings/${soon}/budget`));
    expect(total).toEqual({ planned: figures.planned, approved: figures.approved, lines: 3 });
  });

  it("says what the weddings leave AMPM, against the target it set, and notes who looked", async () => {
    const { own, soon, ok, suite } = reports;
    const costs = {
      approved: inr(170_000),
      cost: inr(90_000),
      spent: inr(100_000),
      overspent: inr(5_000),
      margin: inr(30_000),
      marginPercent: 25,
      uncosted: 1,
    };
    const { items, summary } = await read(own.subject, "margins");
    expect(items).toEqual([{ wedding: expect.objectContaining({ id: soon }), ...costs }]);
    expect(summary).toEqual({ weddings: 1, ...costs, target: null });
    const page = await ok(suite.call(SA, "get", `/projects-admin/weddings/${soon}/budget/costs`));
    expect(page.costs.total).toMatchObject({ spent: costs.spent, marginPercent: 25, uncosted: 1 });
    const key = "/admin/configurations/finance.margin_target";
    await ok(suite.call(SA, "put", key, { value: { percent: 26 } }));
    const under = (await read(FA, "margins", `projectId=${soon}`)).summary.target;
    expect(under).toEqual({ percent: 26, under: 1 });
    await ok(suite.call(SA, "put", key, { value: { percent: 0 } }));
    const looks = await suite.prisma.auditEvent.findMany({
      where: { entityType: "report", action: "restricted_read", projectId: soon },
      select: { afterJson: true },
    });
    const filters = { weddings: "current", projectId: soon };
    expect(looks).toEqual([{ afterJson: { report: "margins", filters, count: 1 } }]);
  });

  it("says who is on each wedding, on which paper, and a word for their bills", async () => {
    const { own, hired, soon } = reports;
    const { items, summary } = await read(own.subject, "vendors");
    const raga = items.find(({ id }: { id: string }) => id === hired.optionId);
    expect(raga).toEqual({
      id: hired.optionId,
      wedding: { id: soon, name: "E2E-Reports Soon" },
      vendor: { id: hired.vendorId, name: "E2E-Reports Raga Sound" },
      category: expect.any(String),
      function: null,
      status: "delivering",
      contract: "signed",
      brings: { total: 2, accepted: 1, late: 1 },
      payment: "part_paid",
    });
    expect(summary).toEqual({ vendors: 2, chosen: 1, signed: 1, withLate: 1, latePayments: 0 });
  });

  it("says what became of what clients asked of hotels, and never what AMPM agreed", async () => {
    const { own, soon, suite } = reports;
    const { taken, fresh } = await askedOfHotels(reports);
    const { items, summary } = await read(own.subject, "hotel-requests");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: taken,
      client: "E2E-Reports Sharma",
      wedding: { id: soon, name: "E2E-Reports Soon" },
      status: "client_decision",
      outcome: null,
      hoursToReply: 5,
      visits: { held: 1, next: `${dayIn(5)}T00:00:00.000Z` },
      offer: { amount: inr(4_800_000), isAccepted: true },
      // The suite's own first step, one that is done and one whose day has passed.
      steps: { total: 3, done: 1, late: 1 },
    });
    expect(JSON.stringify(items)).not.toContain("4200000");
    const reached = { visited: 1, offered: 1, accepted: 1, booked: 0 };
    expect(summary).toEqual({ requests: 1, ...reached, usualHoursToReply: 5 });
    const idsOf = async (query: string) => {
      const page = await read(HT, "hotel-requests", `limit=100&${query}`);
      return page.items.map(({ id }: { id: string }) => id);
    };
    // The hotel team reads every client's, by the days they were sent on.
    expect(await idsOf("")).toEqual(expect.arrayContaining([taken, fresh]));
    const lately = await idsOf(`from=${dayIn(-10)}&to=${dayIn(0)}`);
    expect([lately.includes(taken), lately.includes(fresh)]).toEqual([true, false]);
    await suite.prisma.hotelEnquiry.update({
      where: { id: taken },
      data: { status: "closed", outcome: "booked" },
    });
    expect((await read(own.subject, "hotel-requests")).summary.booked).toBe(1);
  });

  it("is about the weddings that go on, those that are over, or all, a page at a time", async () => {
    const { own, soon, over } = reports;
    const idsOf = async (query: string) => {
      const { items, summary, nextCursor } = await read(own.subject, "weddings", query);
      const ids = items.map(({ wedding }: { wedding: { id: string } }) => wedding.id);
      return { ids, nextCursor, weddings: summary.weddings };
    };
    expect((await idsOf("")).ids).toEqual([soon]);
    expect((await idsOf("weddings=finished")).ids).toEqual([over]);
    expect((await idsOf(`projectId=${over}`)).ids).toEqual([over]);
    const first = await idsOf("weddings=all&limit=1");
    expect(first).toEqual({ ids: [over], nextCursor: over, weddings: 2 });
    const second = await idsOf(`weddings=all&limit=1&cursor=${over}`);
    expect(second).toEqual({ ids: [soon], nextCursor: null, weddings: 2 });
  });

  it("is each role's own reports, and no page for anybody else (§5.16)", async () => {
    const { suite, soon, own } = reports;
    const opened = async (subject: string) => {
      const answers = await Promise.all(REPORT_NAMES.map((name) => reports.get(subject, name)));
      return REPORT_NAMES.filter((_, index) => {
        const status = answers[index]?.status;
        expect([200, 404], `${subject} ${REPORT_NAMES[index]}`).toContain(status);
        return status === 200;
      });
    };
    const role = async (key: string) => (await suite.staff(`reports-${key}`, key, soon)).subject;
    expect(await opened(SA)).toEqual([...REPORT_NAMES]);
    expect(await opened(own.subject)).toEqual([...REPORT_NAMES]);
    expect(await opened(FA)).toEqual(["budgets", "margins", "vendors"]);
    expect(await opened(HT)).toEqual(["hotel-requests"]);
    expect(await opened(await role("sales"))).toEqual(["weddings", "answers", "hotel-requests"]);
    expect(await opened(await role("vendor_coordinator"))).toEqual(["vendors"]);
    for (const key of ["creative", "hospitality"]) {
      expect(await opened(await role(key))).toEqual([]);
    }
    expect(await opened("local:client")).toEqual([]);
  });

  it("is a wedding that isn't there to a Project Manager who is not on it", async () => {
    const { own, far } = reports;
    for (const name of REPORT_NAMES.filter((report) => report !== "hotel-requests")) {
      for (const id of [far, NOBODY]) {
        const { status } = await reports.get(own.subject, name, `projectId=${id}`);
        expect(status, name).toBe(404);
      }
    }
  });

  it("is not there while weddings are switched off", async () => {
    await reports.suite.switchTo(false);
    for (const name of REPORT_NAMES) {
      expect((await reports.get(SA, name)).status).toBe(404);
      expect((await reports.get(SA, `${name}/export`)).status).toBe(404);
    }
    await reports.suite.switchTo(true);
  });
});
