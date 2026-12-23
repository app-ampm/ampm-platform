import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";

/** The parts a wedding's client pays in (TW-82, D-325): added, changed, let go and taken off. */
describe("The milestones a wedding is paid in (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;

  beforeAll(async () => {
    payments = await startPayments("E2E-Parts");
    id = await payments.suite.wedding("Kapoor");
  });
  afterAll(async () => payments.suite.close());

  const change = (milestoneId: string, body: object) =>
    payments.at(FA, "patch", id, "payments", `/milestones/${milestoneId}`, body);
  const act = (milestoneId: string, what: string, body?: object) =>
    payments.at(FA, "post", id, "payments", `/milestones/${milestoneId}/${what}`, body);
  const remove = (milestoneId: string) =>
    payments.at(FA, "delete", id, "payments", `/milestones/${milestoneId}`);

  it("reads them in the order they fall due, what has no day last, with the wedding's own code", async () => {
    const wedding = await payments.suite.wedding("Order");
    const rest = { name: "The rest", amount: null, dueDate: null };
    await payments.add(wedding, rest);
    await payments.add(wedding, { name: "Second", dueDate: inDays(40), amount: inr(300) });
    await payments.add(wedding, { name: "First", dueDate: inDays(10), amount: inr(200) });
    const read = await payments.read(wedding);
    expect(read.milestones.map(({ name }) => name)).toEqual(["First", "Second", "The rest"]);
    expect(read.milestones[2]).toMatchObject({ ...rest, status: "pending", received: inr(0) });
    expect(read.totals).toEqual({ asked: inr(500), invoiced: inr(0), received: inr(0) });
    const { code } = await payments.suite.prisma.weddingProject.findUniqueOrThrow({
      where: { id: wedding },
      select: { code: true },
    });
    expect(read.reference).toBe(code);
  });

  it("changes one, and gives “the rest” its amount and day later", async () => {
    const { id: part } = await payments.add(id, { amount: null, dueDate: null });
    const agreed = { amount: inr(750_000), dueDate: inDays(90) };
    expect((await change(part, agreed)).status).toBe(200);
    expect(await payments.milestone(id, part)).toMatchObject({ ...agreed, status: "pending" });
    expect(await payments.audit("payment_milestone", part)).toEqual(["create", "update"]);
    for (const wrong of [{}, { amount: inr(0) }, { status: "paid" }, { name: "" }]) {
      expect((await change(part, wrong)).status, JSON.stringify(wrong)).toBe(400);
    }
    // The same again changes nothing, and is not written down as if it did.
    expect((await change(part, agreed)).status).toBe(200);
    expect(await payments.audit("payment_milestone", part)).toEqual(["create", "update"]);
  });

  it("takes one off that nothing ever happened to, and only that", async () => {
    const fresh = await payments.add(id);
    expect((await remove(fresh.id)).status).toBe(200);
    expect((await remove(fresh.id)).status).toBe(404);
    const invoiced = await payments.add(id);
    await payments.invoice(id, invoiced.id);
    expect((await remove(invoiced.id)).status).toBe(409);
    const paid = await payments.add(id);
    expect((await payments.pay(id, paid.id, 100)).status).toBe(201);
    expect((await remove(paid.id)).status).toBe(409);
  });

  it("lets one go with a reason, which cancels an invoice nothing was paid on, and takes it up again", async () => {
    const part = await payments.sent(id);
    expect((await act(part.id, "waive", { reason: "" })).status).toBe(400);
    const { asked } = (await payments.read(id)).totals;
    expect((await act(part.id, "waive", { reason: "AMPM’s gift" })).status).toBe(200);
    const gone = await payments.milestone(id, part.id);
    expect(gone).toMatchObject({ status: "waived", waiveReason: "AMPM’s gift", invoice: null });
    const read = await payments.read(id);
    expect(read.totals.asked.minor).toBe(asked.minor - 500_000);
    expect(read.cancelled[0]).toMatchObject({
      id: part.invoice?.id,
      cancelReason: "AMPM’s gift",
      milestoneName: part.name,
    });
    for (const [what, body] of [
      ["waive", { reason: "Again" }],
      ["invoices", { number: "X-1", issueDate: TODAY, dueDate: TODAY, amount: inr(1) }],
      ["received", { amount: inr(1), paidOn: TODAY, reference: "X" }],
    ] as const) {
      expect((await act(part.id, what, body)).status, what).toBe(409);
    }
    expect((await change(part.id, { name: "Other" })).status).toBe(409);
    expect((await act(part.id, "restore")).status).toBe(200);
    expect(await payments.milestone(id, part.id)).toMatchObject({
      status: "pending",
      waiveReason: null,
    });
    expect((await act(part.id, "restore")).status).toBe(409);
  });

  it("does not let go of what is paid", async () => {
    const { id: part } = await payments.add(id, { amount: inr(900) });
    await payments.pay(id, part, 900);
    expect((await act(part, "waive", { reason: "A gift" })).status).toBe(409);
  });

  it("belongs to its wedding", async () => {
    const other = await payments.suite.wedding("Other");
    const { id: part } = await payments.add(other);
    expect((await change(part, { name: "Mine now" })).status).toBe(404);
    expect((await act(part, "waive", { reason: "Mine" })).status).toBe(404);
  });
});
