import type { CostEntryList } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, SA } from "./budget-suite.js";
import { PAPER, TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";

/** What hotels and vendors ask AMPM to pay for a wedding, and what AMPM paid them (TW-81, GP-17, D-325). */
describe("The bills of a wedding's hotels and vendors (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let hotelId: string;

  beforeAll(async () => {
    payments = await startPayments("E2E-Bills");
    id = await payments.suite.wedding("Kapoor");
    hotelId = await payments.contracts.hotel(id);
  });
  afterAll(async () => payments.suite.close());

  const change = (billId: string, body: object) =>
    payments.at(FA, "patch", id, "bills", `/${billId}`, body);
  const cancel = (billId: string) =>
    payments.at(FA, "post", id, "bills", `/${billId}/cancel`, { reason: "Sent twice" });
  const pay = (billId: string, minor: number, reference = `NEFT-${minor}`) =>
    payments.at(FA, "post", id, "bills", `/${billId}/payments`, {
      amount: inr(minor),
      paidOn: TODAY,
      reference,
    });
  const costsOn = async (lineId: string): Promise<CostEntryList> => {
    const path = `/lines/${lineId}/cost-entries`;
    return (await payments.contracts.budget.at(SA, "get", id, path)).body.data;
  };

  it("adds up what was billed and paid, what is owed first and the soonest due of it", async () => {
    const wedding = await payments.suite.wedding("Totals");
    const later = await payments.owe(wedding, { dueDate: inDays(30), cost: inr(700) });
    const sooner = await payments.owe(wedding, { dueDate: inDays(3), cost: inr(200) });
    const settled = await payments.owe(wedding, { dueDate: inDays(1), cost: inr(100) });
    const path = `/${settled.id}/payments`;
    const entry = { amount: inr(100), paidOn: TODAY, reference: "CASH-1", method: "cash" };
    const paid = await payments.at(FA, "post", wedding, "bills", path, entry);
    expect(paid.status, JSON.stringify(paid.body)).toBe(201);
    const list = await payments.bills(wedding);
    expect(list.items.map((bill) => bill.id)).toEqual([sooner.id, later.id, settled.id]);
    expect(list.totals).toEqual({ billed: inr(1_000), paid: inr(100) });
    expect(list.items[2]).toMatchObject({
      status: "paid",
      party: "vendor",
      supplier: { hotelId: null, name: "Marigold Décor" },
      payments: [{ method: "cash", reference: "CASH-1", amount: inr(100) }],
    });
  });

  it("is still written down once the wedding is closed, and Finance and the Super Admins hear it", async () => {
    const { prisma, userId } = payments.suite;
    const wedding = await payments.suite.wedding("Late");
    const heardBy = async (subject: string) => payments.heard(await userId(subject), wedding);
    await payments.owe(wedding);
    expect(await heardBy(SA)).toEqual([]);
    const closed = { status: "closed", closedAt: new Date() } as const;
    await prisma.weddingProject.update({ where: { id: wedding }, data: closed });
    await payments.owe(wedding);
    expect(await heardBy(SA)).toEqual(["final_account.late_bill"]);
    // Whoever wrote it down knows.
    expect(await heardBy(FA)).toEqual([]);
  });

  it("moves with what AMPM paid, and back when a payment is taken off", async () => {
    const { id: bill } = await payments.owe(id);
    expect((await pay(bill, 100_000)).status).toBe(201);
    expect((await pay(bill, 100_000)).status, "the same transfer").toBe(409);
    expect((await payments.bill(id, bill)).status).toBe("partially_paid");
    expect((await pay(bill, 200_000)).status).toBe(201);
    const paid = await payments.bill(id, bill);
    expect(paid).toMatchObject({ status: "paid", paid: inr(300_000) });
    expect((await cancel(bill)).status).toBe(409);
    for (const entry of paid.payments) {
      const path = `/${bill}/payments/${entry.id}`;
      expect((await payments.at(FA, "delete", id, "bills", path)).status).toBe(200);
      expect((await payments.at(FA, "delete", id, "bills", path)).status).toBe(404);
    }
    expect((await payments.bill(id, bill)).status).toBe("issued");
    expect((await cancel(bill)).status).toBe(200);
    expect((await cancel(bill)).status).toBe(409);
    expect((await pay(bill, 5)).status).toBe(409);
  });

  it("is from a hotel the wedding is at, or a vendor by name, and stays with that side", async () => {
    const { prisma } = payments.suite;
    const elsewhere = await prisma.hotel.findFirstOrThrow({
      where: { id: { not: hotelId } },
      select: { id: true },
    });
    const wrong = {
      supplier: { party: "hotel", hotelId: elsewhere.id },
      number: "X",
      cost: inr(1),
    };
    const days = { issueDate: TODAY, dueDate: TODAY };
    const refused = await payments.at(FA, "post", id, "bills", "", { ...wrong, ...days });
    expect(refused.status).toBe(400);
    const rooms = await payments.owe(id, { supplier: { party: "hotel", hotelId } });
    expect(rooms).toMatchObject({ party: "hotel", supplier: { hotelId } });
    const vendor = { supplier: { party: "vendor", name: "Someone else" } };
    expect((await change(rooms.id, vendor)).status).toBe(409);
    const tomorrow = { number: "Y", cost: inr(1), issueDate: inDays(1), dueDate: inDays(1) };
    expect(
      (await payments.at(FA, "post", id, "bills", "", { ...vendor, ...tomorrow })).status,
    ).toBe(400);
  });

  it("takes a supplier's invoice once, whatever the case of its number", async () => {
    const wrote = { number: "MD/27/001" };
    await payments.owe(id, wrote);
    const again = {
      supplier: { party: "vendor", name: "marigold décor" },
      number: "md/27/001",
      cost: inr(5),
      issueDate: TODAY,
      dueDate: TODAY,
    };
    expect((await payments.at(FA, "post", id, "bills", "", again)).status).toBe(409);
    const other = { ...again, supplier: { party: "vendor", name: "Dhol House" } };
    expect((await payments.at(FA, "post", id, "bills", "", other)).status).toBe(201);
  });

  it("is what was spent on its line of the budget, and follows every change", async () => {
    const { budget } = payments.contracts;
    const [flowers, lights] = [
      await budget.add(id, { side: "vendor" }),
      await budget.add(id, { side: "vendor", title: "Lights" }),
    ];
    const bill = await payments.owe(id, { lineId: flowers.id, number: "L-1", cost: inr(9_000) });
    expect(bill.line).toEqual({ id: flowers.id, title: "Flowers" });
    const [cost] = (await costsOn(flowers.id)).items;
    expect(cost).toMatchObject({
      description: "Invoice L-1 from Marigold Décor",
      amount: inr(9_000),
      incurredAt: TODAY,
      invoiceNumber: "L-1",
    });
    expect((await budget.line(id, flowers.id)).spent).toEqual(inr(9_000));
    // It is put right on the invoice, not on the cost.
    const path = `/lines/${flowers.id}/cost-entries/${cost?.id}`;
    expect((await budget.at(FA, "patch", id, path, { amount: inr(1) })).status).toBe(409);
    expect((await budget.at(FA, "delete", id, path)).status).toBe(409);

    expect((await change(bill.id, { cost: inr(9_500), number: "L-2" })).status).toBe(200);
    expect((await costsOn(flowers.id)).items).toMatchObject([
      { id: cost?.id, amount: inr(9_500), invoiceNumber: "L-2" },
    ]);
    expect((await change(bill.id, { lineId: lights.id })).status).toBe(200);
    expect((await costsOn(flowers.id)).items).toEqual([]);
    expect((await costsOn(lights.id)).total).toEqual(inr(9_500));
    expect((await cancel(bill.id)).status).toBe(200);
    expect((await costsOn(lights.id)).items).toEqual([]);
    expect(await payments.audit("cost_entry", cost?.id ?? "")).toEqual([
      "create",
      "update",
      "update",
      "delete",
    ]);
  });

  it("goes on no line bought from the other side", async () => {
    const rooms = await payments.contracts.budget.add(id, { side: "hotel" });
    const bill = await payments.owe(id);
    const refused = await change(bill.id, { lineId: rooms.id });
    expect(refused.status).toBe(400);
    expect(refused.body.error.details).toMatchObject([{ path: "lineId" }]);
  });

  it("keeps what is printed on it once some of it is paid; its line and notes still change", async () => {
    const bill = await payments.owe(id);
    await pay(bill.id, 100);
    expect((await change(bill.id, { cost: inr(1) })).status).toBe(409);
    const line = await payments.contracts.budget.add(id, { side: "vendor" });
    const notes = { lineId: line.id, internalNotes: "Second half after the sangeet" };
    expect((await change(bill.id, notes)).status).toBe(200);
    expect(await payments.bill(id, bill.id)).toMatchObject({
      line: { id: line.id },
      internalNotes: "Second half after the sangeet",
    });
  });

  it("takes its first PDF from whoever wrote it down, and the next from Finance", async () => {
    const supplier = { party: "hotel", hotelId };
    const bill = await payments.owe(id, { supplier });
    expect((await payments.attach(id, bill.id, "bills", HT)).status).toBe(200);
    expect((await payments.attach(id, bill.id, "bills", HT)).status).toBe(403);
    expect((await payments.attach(id, bill.id, "bills")).status).toBe(200);
    expect((await payments.bill(id, bill.id)).file).toMatchObject({ versionNumber: 2 });
    const link = await payments.link(HT, id, bill.id, "bills");
    expect((await payments.contracts.open(link)).body).toEqual(PAPER);
    // It is filed under the wedding alone, never under the client.
    const filed = await payments.suite.prisma.document.findMany({
      where: { ownerType: "invoice", ownerId: bill.id },
      select: { accountId: true, projectId: true },
    });
    expect(filed).toEqual([1, 2].map(() => ({ accountId: null, projectId: id })));
  });
});
