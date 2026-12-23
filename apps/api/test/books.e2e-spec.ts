import type { BooksFile, BooksSummary } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readWorkbook, type ReadSheet } from "../src/common/workbook/testing/read-workbook.js";
import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { dayIn, startReports, type ReportsSuite } from "./reports-suite.js";
import { PAPER } from "./vendors-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const TAG = "E2E-Books";
const BOOKS = "/projects-admin/books";
const today = () => `from=${dayIn(0)}&to=${dayIn(0)}`;

/** AMPM's books for its accountant (architecture §10, D-343): what is in the file, who takes it, and the note of it. */
describe("AMPM's books (e2e)", () => {
  let reports: ReportsSuite;
  const ask = (subject: string, path = "", query = today()) =>
    reports.suite.call(subject, "get", `${BOOKS}${path}?${query}`);
  const summary = (query?: string): Promise<BooksSummary> => reports.ok(ask(FA, "", query));
  /** The rows of one sheet that this suite wrote. */
  const mine = (sheets: readonly ReadSheet[], name: string) =>
    (sheets.find((sheet) => sheet.name === name)?.rows ?? []).filter((row) =>
      Object.values(row).some((cell) => cell.startsWith(TAG)),
    );
  const taken = async (query?: string) => {
    const file: BooksFile = await reports.ok(ask(FA, "/export", query));
    return { file, sheets: await readWorkbook(Buffer.from(file.workbook, "base64")) };
  };

  beforeAll(async () => {
    reports = await startReports(TAG);
    const { suite, soon, ok } = reports;
    const { call, prisma, accountId, demoAccountId } = suite;
    const base = `${WEDDINGS}/${soon}/payments`;
    const { milestones } = await ok(call(FA, "get", base));
    const milestone = (name: string): { id: string } =>
      milestones.find((row: { name: string }) => row.name === name);
    // An invoice sent for two of the milestones, the second called off again.
    const invoice = async (number: string, { id }: { id: string }, minor: number) => {
      const terms = { number, amount: inr(minor), issueDate: dayIn(0), dueDate: dayIn(5) };
      await ok(call(FA, "post", `${base}/milestones/${id}/invoices`, terms));
      const sent = await prisma.invoice.findFirstOrThrow({ where: { invoiceNumber: number } });
      const file = `${soon}/payments/invoices/${sent.id}/file`;
      await ok(reports.delivery.prices.attach(FA, file, PAPER));
      await ok(call(FA, "post", `${base}/invoices/${sent.id}/send`, {}));
      return `${base}/invoices/${sent.id}`;
    };
    const first = milestone("To hold your dates");
    const early = await invoice(`${TAG}-INV-1`, milestone("The rest"), 60_000);
    await ok(call(FA, "post", `${early}/cancel`, { reason: "Wrong name" }));
    await invoice(`${TAG}-INV-2`, first, 90_000);
    // Some of what they paid goes back to them.
    const paid = await prisma.payment.findFirstOrThrow({
      where: { relatedId: first.id, purpose: "milestone" },
    });
    const back = { amount: inr(5_000), paidOn: dayIn(0), reference: `${TAG}-back` };
    await ok(call(FA, "post", `${base}/received/${paid.id}/refunds`, back));
    // The plan they bought before there was a wedding, one that failed, and one of a demo.
    const plan = {
      direction: "inbound",
      counterpartyType: "client",
      purpose: "subscription",
      amount: "50000.00",
      method: "gateway",
      status: "succeeded",
      paidAt: new Date(),
    } as const;
    await prisma.payment.createMany({
      data: [
        { ...plan, accountId, providerRef: `${TAG}-plan` },
        { ...plan, accountId, providerRef: `${TAG}-failed`, status: "failed" },
        { ...plan, accountId: demoAccountId, providerRef: `${TAG}-demo` },
      ],
    });
  }, 60_000);
  afterAll(async () => reports.suite.close());

  it("holds every invoice of the days, the cancelled one marked and out of what is owed", async () => {
    const { sheets } = await taken();
    const rows = mine(sheets, "Invoices");
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          Date: dayIn(0),
          Invoice: `${TAG}-INV-1`,
          Kind: "To a client",
          Status: "Cancelled",
          "Amount (INR)": "600.00",
          "Paid to date (INR)": "0.00",
          "Left to pay (INR)": "0.00",
        }),
        expect.objectContaining({
          Invoice: `${TAG}-INV-2`,
          Who: `${TAG} Sharma`,
          "What for": "To hold your dates",
          Wedding: `${TAG} Soon`,
          Due: dayIn(5),
          "Amount (INR)": "900.00",
          "Paid to date (INR)": "150.00",
          "Left to pay (INR)": "750.00",
        }),
        expect.objectContaining({
          Kind: "From a vendor",
          Who: `${TAG} Raga Sound`,
          "Amount (INR)": "10.00",
          "Paid to date (INR)": "4.00",
          "Left to pay (INR)": "6.00",
        }),
      ]),
    );
  });

  it("holds all the money that moved, each way in its own column, and none of a demo", async () => {
    const { sheets } = await taken();
    const rows = mine(sheets, "Payments");
    const moved = rows.map((row) => [
      row["Reference"],
      row["Money in (INR)"],
      row["Money out (INR)"],
    ]);
    expect(moved.sort()).toEqual(
      [
        [`${TAG}-To hold your dates`, "200.00", undefined],
        [`${TAG}-The second part`, "50.00", undefined],
        [`${TAG}-back`, undefined, "50.00"],
        [`${TAG}-bill`, undefined, "4.00"],
        [`${TAG}-plan`, "50000.00", undefined],
      ].sort(),
    );
    const by = (reference: string) =>
      rows.find((row) => row["Reference"] === `${TAG}-${reference}`);
    expect(by("To hold your dates")).toMatchObject({
      Invoice: `${TAG}-INV-2`,
      Kind: "Client's payment",
    });
    expect(by("back")).toMatchObject({ Kind: "Given back to a client", Who: `${TAG} Sharma` });
    expect(by("bill")).toMatchObject({ Kind: "Paid to a vendor", Who: `${TAG} Raga Sound` });
    expect(by("plan")).toMatchObject({ Kind: "Plan", How: "Online" });
    expect(by("plan")).not.toHaveProperty("Wedding");
  });

  it("holds what was spent, by the line it was spent on, and no bank detail or note anywhere", async () => {
    const { sheets, file } = await taken();
    expect(mine(sheets, "Costs")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ "Budget line": "Flowers", "Amount (INR)": "950.00" }),
        expect.objectContaining({ "Budget line": "Tent", "Amount (INR)": "50.00" }),
      ]),
    );
    const columns = sheets.flatMap((sheet) => sheet.columns);
    expect(columns.filter((name) => /bank|account|IFSC|note|phone|email/i.test(name))).toEqual([]);
    expect(file.rowCount).toBe(sheets.slice(1).reduce((count, { rows }) => count + rows.length, 0));
  });

  it("says before it is taken what the file comes to, the same as its first sheet", async () => {
    const [sums, { sheets }] = await Promise.all([summary(), taken()]);
    const { sent, received, moneyIn, moneyOut, costs, invoicedCosts } = sums;
    expect(sheets[0]?.rows.map((row) => [row["How many"], row["Amount (INR)"]])).toEqual(
      [sent, received, moneyIn, moneyOut, costs, invoicedCosts].map(({ count, amount }) => [
        String(count),
        (amount.minor / 100).toFixed(2),
      ]),
    );
    const nothing = await summary(`from=${dayIn(400)}&to=${dayIn(400)}`);
    expect(nothing).toMatchObject({ sent: { count: 0 }, moneyIn: { count: 0 } });
    expect(nothing).toMatchObject({ costs: { count: 0, amount: { minor: 0 } } });
  });

  it("keeps to its days, both ends among them", async () => {
    const before = await taken(`from=${dayIn(-3)}&to=${dayIn(-1)}`);
    expect(mine(before.sheets, "Payments")).toEqual([]);
    const until = await taken(`from=${dayIn(-3)}&to=${dayIn(0)}`);
    expect(mine(until.sheets, "Payments")).toHaveLength(5);
  });

  it("is taken by Finance and the Super Admin, and is not there for anybody else", async () => {
    const status = async (subject: string) => {
      const answers = await Promise.all([ask(subject), ask(subject, "/export")]);
      return answers.map((answer) => answer.status);
    };
    for (const subject of [SA, FA]) expect(await status(subject)).toEqual([200, 200]);
    const coordinator = await reports.suite.staff("books-vc", "vendor_coordinator", reports.soon);
    const others = [PM, HT, reports.own.subject, coordinator.subject, "local:client"];
    for (const subject of others) expect(await status(subject)).toEqual([404, 404]);
  });

  it("writes down who looked and who took it, for which days, and how many rows it had", async () => {
    const { suite } = reports;
    const { file } = await taken();
    await summary();
    const notes = await suite.prisma.auditEvent.findMany({
      where: { entityType: "report", actorUserId: await suite.userId(FA) },
      orderBy: { id: "desc" },
      take: 2,
      select: { action: true, afterJson: true },
    });
    const filters = { from: dayIn(0), to: dayIn(0) };
    expect(notes).toEqual([
      { action: "restricted_read", afterJson: { report: "books", filters, count: file.rowCount } },
      { action: "export", afterJson: { report: "books", filters, rowCount: file.rowCount } },
    ]);
  });

  it("refuses days that are not days, more than a year, and anything beside them", async () => {
    for (const query of [
      "",
      `from=${dayIn(1)}&to=${dayIn(0)}`,
      `from=${dayIn(-400)}&to=${dayIn(0)}`,
    ]) {
      expect((await ask(FA, "", query)).status).toBe(400);
    }
    expect((await ask(FA, "/export", `${today()}&limit=5`)).status).toBe(400);
  });
});
