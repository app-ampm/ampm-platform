import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PaymentReminders } from "../src/modules/wedding-payments/payment-reminders.service.js";
import { FA, inr, SA } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a family is reminded of an invoice (TW-82, D-325): before its day, while it is late, and by hand. */
describe("The reminders of an invoice (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Remind");
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.family("rem-k", id);
  });
  afterAll(async () => payments.suite.close());

  const run = (days: number) =>
    payments.suite.app.get(PaymentReminders).run(new Date(Date.now() + days * DAY_MS));
  const heard = async (milestoneId: string) =>
    (await payments.heard(kiara.userId, milestoneId)).filter((key) => /due_soon|late/.test(key));
  const byHand = (projectId: string, milestoneId: string) =>
    payments.at(FA, "post", projectId, "payments", `/milestones/${milestoneId}/remind`);

  it("go three days before, and a day, a week and two weeks after, once each", async () => {
    const { id: part } = await payments.sent(id, { dueDate: inDays(10) });
    await run(6);
    expect(await heard(part)).toEqual([]);
    for (const day of [7, 7, 8, 10]) await run(day);
    expect(await heard(part)).toEqual(["payment.due_soon"]);
    for (const day of [11, 12, 17, 18, 25, 32, 60]) await run(day);
    const late = Array.from({ length: 3 }, () => "payment.late");
    expect(await heard(part)).toEqual(["payment.due_soon", ...late]);
    expect((await payments.milestone(id, part)).remindedAt).not.toBeNull();
  });

  it("stop once it is paid, and leave alone what has no invoice", async () => {
    const paid = await payments.sent(id, { dueDate: inDays(5), amount: inr(100) });
    await payments.pay(id, paid.id, 100);
    const bare = await payments.add(id, { dueDate: inDays(5) });
    const partly = await payments.sent(id, { dueDate: inDays(5), amount: inr(100) });
    await payments.pay(id, partly.id, 40);
    await run(2);
    expect(await heard(paid.id)).toEqual([]);
    expect(await heard(bare.id)).toEqual([]);
    expect(await heard(partly.id)).toEqual(["payment.due_soon"]);
  });

  it("never go for one that was paid before its invoice was sent", async () => {
    const part = await payments.add(id, { dueDate: inDays(5), amount: inr(100) });
    await payments.pay(id, part.id, 100);
    await payments.invoice(id, part.id);
    const invoiceId = (await payments.milestone(id, part.id)).invoice?.id ?? "";
    await payments.attach(id, invoiceId);
    const send = `/invoices/${invoiceId}/send`;
    expect((await payments.at(FA, "post", id, "payments", send)).status).toBe(200);
    for (const day of [2, 6, 12, 19]) await run(day);
    expect(await heard(part.id)).toEqual([]);
    expect((await byHand(id, part.id)).status).toBe(409);
  });

  it("leave one whose money AMPM gave back to a person", async () => {
    const part = await payments.sent(id, { dueDate: inDays(5), amount: inr(100) });
    await payments.pay(id, part.id, 100);
    const [paid] = (await payments.milestone(id, part.id)).payments;
    const body = { amount: inr(100), paidOn: TODAY, reference: "GAVE-1" };
    const path = `/received/${paid?.id}/refunds`;
    expect((await payments.at(FA, "post", id, "payments", path, body)).status).toBe(201);
    await run(2);
    expect(await heard(part.id)).toEqual([]);
  });

  it("wait while the wedding is on hold", async () => {
    const held = await payments.suite.wedding("Held");
    const dev = await payments.suite.family("rem-d", held);
    const part = await payments.sent(held, { dueDate: inDays(5) });
    const reason = { reason: "The family asked for time" };
    const path = `${WEDDINGS}/${held}`;
    expect((await payments.suite.call(SA, "post", `${path}/hold`, reason)).status).toBe(200);
    await run(2);
    expect(await payments.heard(dev.userId, part.id)).toEqual(["payment.invoice_sent"]);
    expect((await payments.suite.call(SA, "post", `${path}/resume`)).status).toBe(200);
    await run(3);
    expect(await payments.heard(dev.userId, part.id)).toEqual([
      "payment.invoice_sent",
      "payment.due_soon",
    ]);
  });

  it("go by hand once a day at most, and only for an invoice that is owed", async () => {
    const part = await payments.sent(id, { dueDate: inDays(-4) });
    expect((await byHand(id, part.id)).status, "it was sent today").toBe(409);
    const yesterday = new Date(Date.now() - DAY_MS);
    await payments.suite.prisma.invoice.updateMany({
      where: { paymentMilestoneId: part.id },
      data: { sentAt: yesterday },
    });
    const told = await byHand(id, part.id);
    expect(told.status, JSON.stringify(told.body)).toBe(200);
    expect(await heard(part.id)).toEqual(["payment.late"]);
    expect((await byHand(id, part.id)).status).toBe(409);
    const bare = await payments.add(id);
    expect((await byHand(id, bare.id)).status).toBe(409);
    const alone = await payments.suite.wedding("Alone");
    const unheard = await payments.sent(alone);
    expect((await byHand(alone, unheard.id)).status, "nobody signs in").toBe(409);
  });
});
