import type { DueMilestoneList } from "@ampm/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { PaymentReminders } from "../src/modules/wedding-payments/payment-reminders.service.js";
import { FA, SA } from "./budget-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const BANK = "/admin/configurations/finance.bank_details";
const NO_BANK = { accountName: null, bankName: null, accountNumber: null, ifsc: null };
/** Synthetic throughout: no bank has this code. */
const SAMPLE_BANK = {
  accountName: "AMPM Sample Account",
  bankName: "Sample Bank",
  accountNumber: "000000000000",
  ifsc: "SMPL0000000",
};

/** How a family pays by bank transfer (CP-25, D-326): the account, and telling AMPM that it is done. */
describe("A family that says it has paid (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;
  let dev: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-SaysPaid");
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.family("say-k", id);
    dev = await payments.suite.family("say-d", id);
  });
  afterEach(async () => bank(NO_BANK));
  afterAll(async () => payments.suite.close());

  const bank = async (value: object) => {
    const res = await payments.suite.call(SA, "put", BANK, { value });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const say = ({ subject }: { subject: string }, milestoneId: string) =>
    payments.suite.call(subject, "post", `/projects/payment-milestones/${milestoneId}/said-paid`);
  const told = async () => {
    const rows = await payments.suite.prisma.notification.findMany({
      where: { templateKey: "payment.said_paid", entityId: id, channel: "in_app" },
      select: { recipientId: true },
    });
    return rows.length;
  };
  const byHand = (milestoneId: string) =>
    payments.at(FA, "post", id, "payments", `/milestones/${milestoneId}/remind`);

  it("reads AMPM's account while an invoice waits, once AMPM has filled it in", async () => {
    const waiting = await payments.sent(id);
    expect((await payments.theirs(kiara, id)).payTo).toBeNull();
    await bank(SAMPLE_BANK);
    expect((await payments.theirs(kiara, id)).payTo).toEqual(SAMPLE_BANK);
    expect((await payments.theirOne(kiara, waiting.id)).payTo).toEqual(SAMPLE_BANK);
    const later = await payments.add(id);
    expect((await payments.theirOne(kiara, later.id)).payTo, "nothing to pay yet").toBeNull();
  });

  it("AC-06.2: tells Finance once, moves no money, and shows both sides the same", async () => {
    const part = await payments.sent(id);
    const before = await told();
    const answered = await say(kiara, part.id);
    expect(answered.status, JSON.stringify(answered.body)).toBe(200);
    const { milestone } = answered.body.data;
    expect(milestone).toMatchObject({ status: "invoiced", received: { minor: 0 }, payments: [] });
    const finance = (await told()) - before;
    expect(finance).toBeGreaterThan(0);

    // Said again, by either of them, it stands as it was.
    for (const who of [kiara, dev]) {
      const again = await say(who, part.id);
      expect(again.body.data.milestone.saidPaidAt).toBe(milestone.saidPaidAt);
    }
    expect((await told()) - before).toBe(finance);
    expect(await payments.theirs(dev, id)).toEqual(await payments.theirs(kiara, id));
    const { budget } = payments.contracts;
    expect(await budget.theirs(dev, id)).toEqual(await budget.theirs(kiara, id));
    for (const { subject } of [kiara, dev]) {
      const paper = `/projects/payment-milestones/${part.id}/invoice/link`;
      const statement = `/projects/weddings/${id}/budget/statement/link`;
      for (const path of [paper, statement]) {
        expect((await payments.suite.call(subject, "post", path)).status, path).toBe(201);
      }
    }

    const theirs = await payments.milestone(id, part.id);
    expect(theirs.saidPaid).toEqual({ at: milestone.saidPaidAt, by: expect.any(String) });
    const path = "/projects-admin/payment-milestones?view=soon&limit=100";
    const due: DueMilestoneList = (await payments.suite.call(FA, "get", path)).body.data;
    expect(due.items.find((row) => row.id === part.id)?.saidPaidAt).toBe(milestone.saidPaidAt);
    expect(await payments.audit("payment_milestone", part.id)).toContain("update");
  });

  it("is over once Finance writes the money down, all of it or some", async () => {
    for (const minor of [500_000, 200_000]) {
      const part = await payments.sent(id);
      expect((await say(kiara, part.id)).status).toBe(200);
      expect((await payments.pay(id, part.id, minor)).status).toBe(201);
      expect((await payments.milestone(id, part.id)).saidPaid, String(minor)).toBeNull();
    }
  });

  it("is over once AMPM lets the milestone go, or cancels its invoice", async () => {
    const waived = await payments.sent(id);
    await say(kiara, waived.id);
    const reason = { reason: "A gift from AMPM" };
    const waive = `/milestones/${waived.id}/waive`;
    expect((await payments.at(FA, "post", id, "payments", waive, reason)).status).toBe(200);
    const cancelled = await payments.sent(id);
    await say(kiara, cancelled.id);
    const cancel = `/invoices/${cancelled.invoice?.id}/cancel`;
    expect((await payments.at(FA, "post", id, "payments", cancel, reason)).status).toBe(200);
    for (const milestoneId of [waived.id, cancelled.id]) {
      expect((await payments.milestone(id, milestoneId)).saidPaid).toBeNull();
    }
  });

  it("stops the reminders, until Finance looked and asks again by hand", async () => {
    const part = await payments.sent(id, { dueDate: inDays(5) });
    await say(kiara, part.id);
    const run = (days: number) =>
      payments.suite.app.get(PaymentReminders).run(new Date(Date.now() + days * DAY_MS));
    const heard = async () =>
      (await payments.heard(kiara.userId, part.id)).filter((key) => /due_soon|late/.test(key));
    await run(2);
    expect(await heard()).toEqual([]);
    const yesterday = new Date(Date.now() - DAY_MS);
    await payments.suite.prisma.invoice.updateMany({
      where: { paymentMilestoneId: part.id },
      data: { sentAt: yesterday },
    });
    expect((await byHand(part.id)).status).toBe(200);
    expect(await heard()).toEqual(["payment.due_soon"]);
    expect((await payments.milestone(id, part.id)).saidPaid).toBeNull();
    await run(6);
    expect(await heard()).toEqual(["payment.due_soon", "payment.late"]);
  });

  it("can only be said of an invoice that waits, also while the wedding is on hold", async () => {
    const bare = await payments.add(id);
    expect((await say(kiara, bare.id)).status, "no invoice").toBe(409);
    const paid = await payments.sent(id);
    await payments.pay(id, paid.id, 500_000);
    expect((await say(kiara, paid.id)).status, "paid already").toBe(409);

    const part = await payments.sent(id);
    const hold = `${WEDDINGS}/${id}`;
    const reason = { reason: "The family asked for time" };
    expect((await payments.suite.call(SA, "post", `${hold}/hold`, reason)).status).toBe(200);
    expect((await say(kiara, part.id)).status).toBe(200);
    expect((await payments.suite.call(SA, "post", `${hold}/resume`)).status).toBe(200);
  });

  it("is not there for anyone else: another family, the team or a demo", async () => {
    const part = await payments.sent(id);
    const elsewhere = await payments.suite.wedding("Elsewhere");
    const stranger = await payments.suite.family("say-s", elsewhere);
    for (const subject of [stranger.subject, SA, FA, "local:demo"]) {
      expect((await say({ subject }, part.id)).status, subject).toBe(404);
    }
    expect((await payments.milestone(id, part.id)).saidPaid).toBeNull();
  });
});
