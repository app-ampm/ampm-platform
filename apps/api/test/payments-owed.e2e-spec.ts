import type { DueBillList, DueMilestoneList, PaymentsViews } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";

/** What is owed over every wedding (TW-82, D-325): from clients, and to hotels and vendors. */
describe("What is owed over every wedding (e2e)", () => {
  let payments: PaymentsSuite;
  let mine: string;
  let others: string;
  let onlyOthers: string;
  let sales: string;
  const part: Record<string, string> = {};

  beforeAll(async () => {
    payments = await startPayments("E2E-Owed");
    const { suite } = payments;
    mine = await suite.wedding("Mine");
    others = await suite.wedding("Others");
    onlyOthers = (await suite.staff("owed-pm", "project_manager", others)).subject;
    sales = (await suite.staff("owed-sm", "sales")).subject;
  });
  afterAll(async () => payments.suite.close());

  const milestones = async (subject: string, query = ""): Promise<DueMilestoneList> => {
    const path = `/projects-admin/payment-milestones${query}`;
    const res = await payments.suite.call(subject, "get", path);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const bills = async (subject: string, query = ""): Promise<DueBillList> => {
    const res = await payments.suite.call(subject, "get", `/projects-admin/bills${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  /** What is on one of this suite's weddings, among whatever else the database holds. */
  const ours = <T extends { readonly wedding: { readonly id: string } }>(items: readonly T[]) =>
    items.filter(({ wedding }) => wedding.id === mine || wedding.id === others);
  /** How far each count moved while something was done. */
  const moved = async (
    read: () => Promise<{ views: PaymentsViews }>,
    act: () => Promise<unknown>,
  ) => {
    const { views: before } = await read();
    await act();
    const { views: after } = await read();
    const by = (view: "late" | "soon" | "later") => [
      after[view].count - before[view].count,
      after[view].owed.minor - before[view].owed.minor,
    ];
    return {
      late: by("late"),
      soon: by("soon"),
      later: by("later"),
      paid: after.paid - before.paid,
    };
  };

  it("sorts what clients owe into late, soon, later and paid, less what they paid", async () => {
    const change = await moved(
      () => milestones(FA),
      async () => {
        part["late"] = (await payments.sent(mine, { dueDate: inDays(-3), amount: inr(900) })).id;
        await payments.pay(mine, part["late"], 200);
        part["today"] = (await payments.add(mine, { dueDate: inDays(0), amount: inr(10) })).id;
        part["soon"] = (await payments.add(others, { dueDate: inDays(30), amount: inr(300) })).id;
        part["later"] = (await payments.add(mine, { dueDate: inDays(31), amount: inr(4_000) })).id;
        part["rest"] = (await payments.add(mine, { dueDate: null, amount: null })).id;
        part["paid"] = (await payments.add(mine, { dueDate: inDays(-9), amount: inr(50) })).id;
        await payments.pay(mine, part["paid"], 50);
        part["gone"] = (await payments.add(mine, { dueDate: inDays(-9) })).id;
        const waive = `/milestones/${part["gone"]}/waive`;
        await payments.at(FA, "post", mine, "payments", waive, { reason: "A gift" });
      },
    );
    expect(change).toEqual({ late: [1, 700], soon: [2, 310], later: [2, 4_000], paid: 1 });
    const listed = async (view: string) =>
      ours((await milestones(FA, `?view=${view}&limit=100`)).items).map(({ id }) => id);
    expect(await listed("late")).toEqual([part["late"]]);
    expect(await listed("soon")).toEqual([part["today"], part["soon"]]);
    expect(await listed("later")).toEqual([part["later"], part["rest"]]);
    expect(await listed("paid")).toEqual([part["paid"]]);
    const [late] = ours((await milestones(FA)).items);
    expect(late).toMatchObject({
      amount: inr(900),
      received: inr(200),
      status: "invoiced",
      wedding: { id: mine },
    });
    expect(late?.invoiceNumber).not.toBeNull();
  });

  it("shows a Project Manager their own weddings, Sales every one, and the hotel team none", async () => {
    const all = await milestones(onlyOthers, "?view=soon&limit=100");
    expect(all.items.map(({ id }) => id)).toEqual([part["soon"]]);
    expect(all.views).toMatchObject({ late: { count: 0 }, soon: { count: 1, owed: inr(300) } });
    const everything = ours((await milestones(sales, "?view=soon&limit=100")).items);
    expect(everything.map(({ id }) => id)).toEqual([part["today"], part["soon"]]);
    for (const path of ["payment-milestones"]) {
      const res = await payments.suite.call(HT, "get", `/projects-admin/${path}`);
      expect(res.status).toBe(404);
    }
  });

  it("keeps bills to those who read each side", async () => {
    const hotelId = await payments.contracts.hotel(mine);
    const rooms = { supplier: { party: "hotel", hotelId }, dueDate: inDays(5), cost: inr(600) };
    const { id: hotel } = await payments.owe(mine, rooms);
    const { id: vendor } = await payments.owe(others, { dueDate: inDays(6), cost: inr(70) });
    const listed = async (subject: string) =>
      ours((await bills(subject, "?view=soon&limit=100")).items).map(({ id }) => id);
    expect(await listed(SA)).toEqual([hotel, vendor]);
    expect(await listed(HT)).toEqual([hotel]);
    expect(await listed(PM)).toEqual([hotel, vendor]);
    expect(await listed(onlyOthers)).toEqual([vendor]);
    const vendors = await payments.suite.staff("owed-vc", "vendor_coordinator", others);
    expect(await listed(vendors.subject)).toEqual([vendor]);
    const res = await payments.suite.call(sales, "get", "/projects-admin/bills");
    expect(res.status, "Sales reads no bill").toBe(404);
  });

  it("goes on a page at a time, and leaves out a sample wedding", async () => {
    const first = await milestones(FA, "?view=soon&limit=1");
    expect(first.items).toHaveLength(1);
    const second = await milestones(FA, `?view=soon&limit=1&cursor=${first.nextCursor}`);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
    const { prisma } = payments.suite;
    await prisma.weddingProject.update({ where: { id: others }, data: { isDemo: true } });
    const left = ours((await milestones(FA, "?view=soon&limit=100")).items);
    await prisma.weddingProject.update({ where: { id: others }, data: { isDemo: false } });
    expect(left.map(({ id }) => id)).toEqual([part["today"]]);
  });
});
