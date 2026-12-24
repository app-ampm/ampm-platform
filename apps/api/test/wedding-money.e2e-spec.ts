import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";
import type { Login } from "./weddings-suite.js";

const PLAN_PAYMENTS = "/crm/portal/payments";

/** What a wedding's client paid, and what AMPM gave back of it (TW-81, AC-36.6, D-325). */
describe("The money a wedding's client pays (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Received");
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.family("rec-k", id);
  });
  afterAll(async () => payments.suite.close());

  const giveBack = (paymentId: string, minor: number, extra?: object) =>
    payments.at(FA, "post", id, "payments", `/received/${paymentId}/refunds`, {
      amount: inr(minor),
      paidOn: TODAY,
      reference: `BACK-${minor}-${paymentId.slice(-6)}`,
      ...extra,
    });
  const takeOff = (paymentId: string) =>
    payments.at(FA, "delete", id, "payments", `/received/${paymentId}`);
  /** Where a milestone and its invoice stand. */
  const standing = async (milestoneId: string) => {
    const { status, received, invoice } = await payments.milestone(id, milestoneId);
    return [status, invoice?.status ?? null, received.minor];
  };

  it("moves the milestone and its invoice as it arrives, and tells the family and whoever runs the wedding", async () => {
    const part = await payments.sent(id);
    expect(await standing(part.id)).toEqual(["invoiced", "issued", 0]);
    expect((await payments.pay(id, part.id, 200_000)).status).toBe(201);
    expect(await standing(part.id)).toEqual(["invoiced", "partially_paid", 200_000]);
    expect((await payments.pay(id, part.id, 300_000)).status).toBe(201);
    expect(await standing(part.id)).toEqual(["paid", "paid", 500_000]);
    expect(await payments.heard(kiara.userId, part.id)).toEqual([
      "payment.invoice_sent",
      "payment.received",
      "payment.received",
    ]);
    const lead = await payments.suite.userId("local:pm");
    expect(await payments.heard(lead, id)).toContain("payment.milestone_paid");
    const { milestone, reference } = await payments.theirOne(kiara, part.id);
    expect(reference).toBe((await payments.read(id)).reference);
    expect(milestone).toMatchObject({
      status: "paid",
      payments: [
        { amount: inr(200_000), method: "bank_transfer", givenBack: inr(0) },
        { amount: inr(300_000), method: "bank_transfer", givenBack: inr(0) },
      ],
    });
  });

  it("is taken without an invoice too, and one paid long ago is news to nobody", async () => {
    const part = await payments.add(id, { amount: inr(1_000) });
    expect((await payments.pay(id, part.id, 1_000, { paidOn: inDays(-30) })).status).toBe(201);
    expect(await standing(part.id)).toEqual(["paid", null, 1_000]);
    expect(await payments.heard(kiara.userId, part.id)).toEqual([]);
  });

  it("needs an amount to be paid against, a day that has come, and a reference used once", async () => {
    const rest = await payments.add(id, { amount: null, dueDate: null });
    expect((await payments.pay(id, rest.id, 100)).status).toBe(409);
    const part = await payments.add(id);
    const body = { reference: "UTR-77" };
    expect((await payments.pay(id, part.id, 100, { paidOn: inDays(1) })).status).toBe(400);
    expect((await payments.pay(id, part.id, 0)).status).toBe(400);
    expect((await payments.pay(id, part.id, 100, { method: "gateway" })).status).toBe(400);
    expect((await payments.pay(id, part.id, 100, { reference: "" })).status).toBe(400);
    expect((await payments.pay(id, part.id, 100, body)).status).toBe(201);
    expect((await payments.pay(id, part.id, 100, { reference: "utr-77" })).status).toBe(409);
    // One transfer can pay for two milestones.
    const other = await payments.add(id);
    expect((await payments.pay(id, other.id, 100, body)).status).toBe(201);
  });

  it("AC-36.6: gives back no more than is left of the payment, and the milestone is owed again", async () => {
    const part = await payments.sent(id);
    await payments.pay(id, part.id, 500_000);
    const [paid] = (await payments.milestone(id, part.id)).payments;
    const paymentId = paid?.id ?? "";
    expect((await giveBack(paymentId, 500_001)).status, "more than was paid").toBe(400);
    expect((await giveBack(paymentId, 100, { paidOn: inDays(-2) })).status, "before").toBe(400);
    expect((await giveBack(paymentId, 150_000)).status).toBe(201);
    expect((await giveBack(paymentId, 350_001)).status, "more than is left").toBe(400);
    expect(await standing(part.id)).toEqual(["invoiced", "partially_paid", 350_000]);
    const read = await payments.milestone(id, part.id);
    expect(read.payments).toMatchObject([{ id: paymentId, refunds: [{ amount: inr(150_000) }] }]);
    const { milestone } = await payments.theirOne(kiara, part.id);
    expect(milestone.payments).toMatchObject([{ givenBack: inr(150_000) }]);
    // A refund isn't given back again.
    const refundId = read.payments[0]?.refunds[0]?.id ?? "";
    expect((await giveBack(refundId, 10)).status).toBe(400);
    const stored = await payments.suite.prisma.payment.findUniqueOrThrow({
      where: { id: refundId },
    });
    expect(stored).toMatchObject({
      direction: "outbound",
      counterpartyType: "client",
      purpose: "refund",
      refundOfPaymentId: paymentId,
      clientVisible: true,
    });
  });

  it("AC-36.6: never gives back what AMPM paid a vendor", async () => {
    const bill = await payments.owe(id, { cost: inr(9_000) });
    const entry = { amount: inr(9_000), paidOn: TODAY, reference: "NEFT-5" };
    const path = `/${bill.id}/payments`;
    expect((await payments.at(FA, "post", id, "bills", path, entry)).status).toBe(201);
    const [out] = (await payments.bill(id, bill.id)).payments;
    const refused = await giveBack(out?.id ?? "", 100);
    expect(refused.status).toBe(400);
    expect(refused.body.error.details).toMatchObject([{ path: "paymentId" }]);
    // Nor is it taken off here, where only the client's money is.
    expect((await takeOff(out?.id ?? "")).status).toBe(404);
  });

  it("is taken off when it was a mistake, a refund before the payment it is of", async () => {
    const part = await payments.sent(id);
    await payments.pay(id, part.id, 500_000);
    const [paid] = (await payments.milestone(id, part.id)).payments;
    await giveBack(paid?.id ?? "", 1_000);
    expect((await takeOff(paid?.id ?? "")).status).toBe(409);
    const refund = (await payments.milestone(id, part.id)).payments[0]?.refunds[0];
    expect((await takeOff(refund?.id ?? "")).status).toBe(200);
    expect(await standing(part.id)).toEqual(["paid", "paid", 500_000]);
    expect((await takeOff(paid?.id ?? "")).status).toBe(200);
    expect(await standing(part.id)).toEqual(["invoiced", "issued", 0]);
    expect((await takeOff(paid?.id ?? "")).status).toBe(404);
    expect(await payments.audit("payment", paid?.id ?? "")).toEqual(["create", "delete"]);
  });

  it("still arrives on a wedding that is over", async () => {
    const over = await payments.suite.wedding("Over");
    const part = await payments.add(over, { amount: inr(400) });
    const data = { status: "closed", closedAt: new Date() } as const;
    await payments.suite.prisma.weddingProject.update({ where: { id: over }, data });
    expect((await payments.pay(over, part.id, 400)).status).toBe(201);
    expect((await payments.milestone(over, part.id)).status).toBe("paid");
  });

  it("stays out of the receipts of the family's plan", async () => {
    const part = await payments.add(id, { amount: inr(700) });
    await payments.pay(id, part.id, 700);
    const [paid] = (await payments.milestone(id, part.id)).payments;
    const { accountId, prisma } = payments.suite;
    const usual = { accountId, direction: "inbound", counterpartyType: "client" } as const;
    const plan = await prisma.payment.create({
      data: {
        ...usual,
        purpose: "subscription",
        amount: "99.00",
        method: "upi",
        status: "succeeded",
        clientVisible: true,
      },
    });
    const { body } = await payments.suite.call(kiara.subject, "get", PLAN_PAYMENTS);
    await prisma.payment.delete({ where: { id: plan.id } });
    const receipts = body.data.items.map((receipt: { id: string }) => receipt.id);
    expect(receipts).toContain(plan.id);
    expect(receipts).not.toContain(paid?.id);
  });
});
