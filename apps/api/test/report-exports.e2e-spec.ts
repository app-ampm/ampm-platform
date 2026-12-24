import type { ReportFile } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, PM, SA } from "./budget-suite.js";
import {
  askedOfHotels,
  dayIn,
  REPORT_NAMES,
  startReports,
  type ReportsSuite,
} from "./reports-suite.js";

/** A report kept as a file (§4 P-10, §5.16, AC-12.6, D-342): what is in it for whom, and the note of who took it. */
describe("The files of the reports (e2e)", () => {
  let reports: ReportsSuite;
  const take = (subject: string, report: string, query?: string) =>
    reports.get(subject, `${report}/export`, query);
  const file = async (subject: string, report: string, query?: string): Promise<ReportFile> =>
    reports.ok(take(subject, report, query));
  /** The file as a table: every row by the names of its columns. */
  const table = ({ csv }: ReportFile) => {
    const [head = "", ...lines] = csv.split("\r\n");
    const names = head.split(",");
    const rows = lines.map((line) =>
      Object.fromEntries(line.split(",").map((cell, index) => [names[index], cell])),
    );
    return { names, rows };
  };

  beforeAll(async () => {
    reports = await startReports("E2E-Files");
    await askedOfHotels(reports);
  }, 60_000);
  afterAll(async () => reports.suite.close());

  it("holds every row with its amounts as numbers, and no page", async () => {
    const { own } = reports;
    const taken = await file(own.subject, "budgets");
    expect(taken).toMatchObject({ rowCount: 1, truncated: false });
    expect(taken.fileName).toBe(`ampm-budgets-${dayIn(0)}.csv`);
    const { rows } = table(taken);
    expect(rows).toEqual([
      expect.objectContaining({
        Wedding: "E2E-Files Soon",
        From: dayIn(20),
        "Dates settled": "No",
        Lines: "3",
        "Planned (INR)": "1800.00",
        "Approved (INR)": "1700.00",
        "Over plan (INR)": "200.00",
        "Received (INR)": "250.00",
        "Late (INR)": "700.00",
      }),
    ]);
    expect(table(await file(own.subject, "answers", "state=late")).rows).toMatchObject([
      { "What was asked": "Tent", Kind: "Budget line", Status: "Submitted", Late: "Yes" },
    ]);
  });

  it("gives Finance what the weddings cost, and their Project Manager no such file", async () => {
    const { own, soon } = reports;
    const { rows } = table(await file(FA, "margins", `projectId=${soon}`));
    expect(rows).toMatchObject([
      { "Expected cost (INR)": "900.00", "Margin (INR)": "300.00", "Margin (%)": "25.0" },
    ]);
    expect((await take(own.subject, "margins")).status).toBe(404);
    expect((await take(PM, "margins", `projectId=${soon}`)).status).toBe(404);
  });

  it("holds what AMPM agreed with a hotel for the Super Admin, and no column of it for the hotel team", async () => {
    const agreed = "Agreed with the hotel (INR)";
    const lately = `from=${dayIn(-10)}`;
    const whole = table(await file(SA, "hotel-requests", lately));
    expect(whole.rows.find(({ Client }) => Client === "E2E-Files Sharma")).toMatchObject({
      "Offered (INR)": "48000.00",
      [agreed]: "42000.00",
    });
    const theirs = await file(HT, "hotel-requests", lately);
    expect(table(theirs).names).not.toContain(agreed);
    expect(theirs.csv).toContain("48000.00");
    expect(theirs.csv).not.toContain("42000.00");
  });

  it("holds no bank detail and no amount of a vendor", async () => {
    const { soon } = reports;
    const { names, rows } = table(await file(SA, "vendors", `projectId=${soon}`));
    expect(names.some((name) => /INR|bank|account|IFSC/i.test(name))).toBe(false);
    expect(rows).toContainEqual(
      expect.objectContaining({ Vendor: "E2E-Files Raga Sound", Bills: "Part paid" }),
    );
  });

  it("is taken by the roles §5.16 names for it, of their own weddings, and by nobody else", async () => {
    const { suite, soon, far, own } = reports;
    const taken = async (subject: string) => {
      const answers = await Promise.all(REPORT_NAMES.map((name) => take(subject, name)));
      return REPORT_NAMES.filter((_, index) => answers[index]?.status === 200);
    };
    const role = async (key: string) => (await suite.staff(`files-${key}`, key, soon)).subject;
    expect(await taken(SA)).toEqual([...REPORT_NAMES]);
    expect(await taken(own.subject)).toEqual(["weddings", "answers", "budgets"]);
    expect(await taken(FA)).toEqual(["budgets", "margins", "vendors"]);
    expect(await taken(HT)).toEqual(["hotel-requests"]);
    expect(await taken(await role("vendor_coordinator"))).toEqual(["vendors"]);
    for (const key of ["sales", "creative", "hospitality"]) {
      expect(await taken(await role(key))).toEqual([]);
    }
    expect(await taken("local:client")).toEqual([]);
    expect((await take(own.subject, "budgets", `projectId=${far}`)).status).toBe(404);
  });

  it("writes down who took which report, what they asked for and how many rows it had", async () => {
    const { own, soon, suite } = reports;
    const taken = { entityType: "report", action: "export" as const, actorUserId: own.userId };
    const before = await suite.prisma.auditEvent.count({ where: taken });
    await file(own.subject, "answers", `state=answered&projectId=${soon}`);
    const notes = await suite.prisma.auditEvent.findMany({
      where: taken,
      orderBy: { id: "asc" },
      select: { projectId: true, afterJson: true },
    });
    const filters = { weddings: "current", projectId: soon, state: "answered" };
    expect(notes).toHaveLength(before + 1);
    expect(notes.at(-1)).toEqual({
      projectId: soon,
      afterJson: { report: "answers", filters, rowCount: 2, truncated: false },
    });
  });

  it("refuses a filter it does not know, so that no file says less than was asked for", async () => {
    expect((await take(SA, "budgets", "limit=5")).status).toBe(400);
    expect((await take(SA, "weddings", "status=live")).status).toBe(400);
  });
});
