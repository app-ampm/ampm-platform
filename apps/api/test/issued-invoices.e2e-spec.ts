import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr } from "./budget-suite.js";
import { PAPER, TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type PaymentsSuite } from "./payments-suite.js";
import type { Login } from "./weddings-suite.js";

/** AMPM's own invoices, made in its accounts software (TW-81, Q16, D-325): written down, sent, cancelled. */
describe("The invoices AMPM sends a family (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Invoiced");
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.family("inv-k", id);
  });
  afterAll(async () => payments.suite.close());

  const on = (invoiceId: string | undefined, method: "post" | "patch", what = "", body?: object) =>
    payments.at(FA, method, id, "payments", `/invoices/${invoiceId}${what}`, body);

  it("waits as a draft the family sees nothing of, then goes with its PDF and tells them", async () => {
    const part = await payments.add(id);
    const wrote = { number: "E2E-INV-A1", amount: inr(480_000), dueDate: inDays(25) };
    expect((await payments.invoice(id, part.id, wrote)).status).toBe(201);
    const draft = await payments.milestone(id, part.id);
    expect(draft).toMatchObject({ status: "pending", invoice: { ...wrote, status: "draft" } });
    const before = (await payments.theirOne(kiara, part.id)).milestone;
    expect(before).toMatchObject({ status: "pending", invoice: null, amount: inr(500_000) });

    expect((await on(draft.invoice?.id, "post", "/send")).status, "no PDF yet").toBe(409);
    expect((await payments.attach(id, draft.invoice?.id ?? "")).status).toBe(200);
    expect(await payments.heard(kiara.userId, part.id)).toEqual([]);
    expect((await on(draft.invoice?.id, "post", "/send")).status).toBe(200);

    // The milestone now asks for what its invoice does.
    const sent = await payments.milestone(id, part.id);
    const asks = { amount: inr(480_000), dueDate: inDays(25), status: "invoiced" };
    expect(sent).toMatchObject({ ...asks, invoice: { status: "issued" } });
    expect(sent.invoice?.sentAt).not.toBeNull();
    expect((await payments.theirOne(kiara, part.id)).milestone).toMatchObject({
      ...asks,
      invoice: { number: "E2E-INV-A1", issueDate: TODAY, dueDate: inDays(25) },
    });
    expect(await payments.heard(kiara.userId, part.id)).toEqual(["payment.invoice_sent"]);
    expect(await payments.audit("invoice", sent.invoice?.id ?? "")).toContain("share");
    expect((await on(sent.invoice?.id, "post", "/send")).status, "twice").toBe(409);
  });

  it("opens its PDF for the team and for the family, through a link of its own", async () => {
    const part = await payments.sent(id);
    const team = await payments.link(FA, id, part.invoice?.id ?? "");
    expect((await payments.contracts.open(team)).body).toEqual(PAPER);
    const path = `/projects/payment-milestones/${part.id}/invoice/link`;
    const theirs = await payments.suite.call(kiara.subject, "post", path);
    expect(theirs.status).toBe(201);
    expect((await payments.contracts.open(theirs.body.data)).body).toEqual(PAPER);
    const drafted = await payments.add(id);
    await payments.invoice(id, drafted.id);
    const draftPath = `/projects/payment-milestones/${drafted.id}/invoice/link`;
    expect((await payments.suite.call(kiara.subject, "post", draftPath)).status).toBe(404);
  });

  it("is put right while it is a draft; once sent, only its notes and a newer PDF", async () => {
    const part = await payments.add(id);
    await payments.invoice(id, part.id);
    const draft = (await payments.milestone(id, part.id)).invoice;
    expect((await on(draft?.id, "patch", "", { amount: inr(1234) })).status).toBe(200);
    expect((await on(draft?.id, "patch", "", { dueDate: inDays(-9) })).status, "days").toBe(400);
    await payments.attach(id, draft?.id ?? "");
    await on(draft?.id, "post", "/send");
    expect((await on(draft?.id, "patch", "", { amount: inr(9) })).status).toBe(409);
    expect((await on(draft?.id, "patch", "", { internalNotes: "Rounded down" })).status).toBe(200);
    expect((await payments.attach(id, draft?.id ?? "")).status).toBe(200);
    const { invoice } = await payments.milestone(id, part.id);
    expect(invoice).toMatchObject({ internalNotes: "Rounded down", file: { versionNumber: 2 } });
    // The milestone keeps to its invoice too.
    const path = `/milestones/${part.id}`;
    const more = { amount: inr(99) };
    expect((await payments.at(FA, "patch", id, "payments", path, more)).status).toBe(409);
    const name = { name: "Renamed" };
    expect((await payments.at(FA, "patch", id, "payments", path, name)).status).toBe(200);
  });

  it("is cancelled with a reason and leaves the family's page, and another takes its place", async () => {
    const part = await payments.sent(id);
    const number = part.invoice?.number;
    expect((await payments.invoice(id, part.id)).status, "one stands").toBe(409);
    expect((await on(part.invoice?.id, "post", "/cancel", {})).status).toBe(400);
    const reason = { reason: "Wrong GST number" };
    expect((await on(part.invoice?.id, "post", "/cancel", reason)).status).toBe(200);
    expect(await payments.milestone(id, part.id)).toMatchObject({
      status: "pending",
      invoice: null,
    });
    expect((await payments.theirOne(kiara, part.id)).milestone.invoice).toBeNull();
    expect((await on(part.invoice?.id, "post", "/cancel", reason)).status).toBe(409);
    expect((await payments.attach(id, part.invoice?.id ?? "")).status).toBe(409);
    // Its number is free again, for the one that puts it right.
    expect((await payments.invoice(id, part.id, { number })).status).toBe(201);
  });

  it("uses a number once, over every wedding and however it is written", async () => {
    const other = await payments.suite.wedding("Other");
    const [here, there] = [await payments.add(id), await payments.add(other)];
    expect((await payments.invoice(id, here.id, { number: "E2E-INV-B7" })).status).toBe(201);
    const again = await payments.invoice(other, there.id, { number: "e2e-inv-b7" });
    expect(again.status).toBe(409);
    expect(again.body.error.message).toContain("number");
  });

  /** A part whose money came before its invoice, which is written, given its PDF and sent after that. */
  const paidFirst = async (paid: number, extra?: object) => {
    const part = await payments.add(id);
    expect((await payments.pay(id, part.id, paid)).status).toBe(201);
    const wrote = await payments.invoice(id, part.id, extra);
    expect(wrote.status, JSON.stringify(wrote.body)).toBe(201);
    const draft = await payments.milestone(id, part.id);
    await payments.attach(id, draft.invoice?.id ?? "");
    const isStill = (await payments.milestone(id, part.id)).status;
    expect((await on(draft.invoice?.id, "post", "/send")).status).toBe(200);
    return { part, draft, isStill };
  };

  it("goes to a family that paid before there was one, and asks for nothing more", async () => {
    const { part, draft, isStill } = await paidFirst(500_000);
    expect([draft.status, draft.invoice?.status, isStill]).toEqual(["paid", "draft", "paid"]);
    expect(await payments.milestone(id, part.id)).toMatchObject({
      status: "paid",
      received: inr(500_000),
      invoice: { status: "paid" },
    });
    const { milestone, payTo } = await payments.theirOne(kiara, part.id);
    expect(payTo).toBeNull();
    expect(milestone).toMatchObject({
      status: "paid",
      amount: inr(500_000),
      invoice: { amount: inr(500_000) },
    });
    const path = `/projects/payment-milestones/${part.id}/invoice/link`;
    expect((await payments.suite.call(kiara.subject, "post", path)).status).toBe(201);
    // What they are told is that its invoice is here, and not how to pay it.
    expect(await payments.heard(kiara.userId, part.id)).toEqual([
      "payment.received",
      "payment.invoice_paid",
    ]);
  });

  it("asks for the rest where it comes to more than what was paid before it", async () => {
    const { part } = await paidFirst(500_000, { amount: inr(590_000) });
    expect(await payments.milestone(id, part.id)).toMatchObject({
      status: "invoiced",
      amount: inr(590_000),
      received: inr(500_000),
      invoice: { status: "partially_paid" },
    });
    expect(await payments.heard(kiara.userId, part.id)).toEqual([
      "payment.received",
      "payment.invoice_sent",
    ]);
  });

  it("is not cancelled once some of it is paid", async () => {
    const part = await payments.sent(id);
    await payments.pay(id, part.id, 100);
    const reason = { reason: "Changed our mind" };
    expect((await on(part.invoice?.id, "post", "/cancel", reason)).status).toBe(409);
  });
});
