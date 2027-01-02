import type { ClosingKey, ClosingList, FinalAccount } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr, PM, SA } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { messageOf } from "./functions-suite.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

/** The three items of the closing list about money, which Finance settles (AC-15.4, D-427). */
describe("The closing list and the wedding's money (e2e)", () => {
  let payments: PaymentsSuite;

  beforeAll(async () => {
    payments = await startPayments("E2E-ClosingMoney");
    const value = { weddings: true, wedding_day: true };
    const flags = "/admin/configurations/feature.flags";
    expect((await payments.suite.call(SA, "put", flags, { value })).status).toBe(200);
  });
  afterAll(async () => payments.suite.close());

  const on = (subject: string, method: "get" | "put", id: string, path: string, body?: object) =>
    payments.suite.call(subject, method, `${WEDDINGS}/${id}${path}`, body);
  const openOf = async (id: string, key: ClosingKey) => {
    const list: ClosingList = (await on(FA, "get", id, "/closing-list")).body.data;
    return list.items.find((item) => item.key === key)?.open;
  };
  const tick = async (id: string, key: ClosingKey) => {
    const res = await on(FA, "put", id, `/closing-list/${key}`, { isTicked: true, version: 1 });
    return res.status === 200 ? 200 : messageOf(res);
  };
  const account = (subject: string, id: string, status: string, version: number) =>
    on(subject, "put", id, "/final-account/status", { status, version });
  const read = async (id: string): Promise<FinalAccount> =>
    (await on(FA, "get", id, "/final-account")).body.data;
  const over = async (name: string) => {
    const id = await payments.suite.wedding(name);
    const data = { status: "closure" } as const;
    await payments.suite.prisma.weddingProject.update({ where: { id }, data });
    return id;
  };
  const line = (id: string) => payments.contracts.budget.add(id, { side: "vendor" });

  it("AC-15.4: ticks nothing while a bill, an invoice or the account is open", async () => {
    const id = await over("Money");
    const last = await payments.add(id, { name: "The rest" });
    const { id: lineId } = await line(id);
    const bill = await payments.owe(id, { number: "MD-9", cost: inr(150_000), lineId });

    expect(await tick(id, "vendors_paid")).toBe("Marigold Décor’s bill MD-9 isn’t paid in full");
    expect(await tick(id, "last_invoice")).toBe("“The rest” has no invoice yet");
    expect(await tick(id, "final_account")).toBe("Nobody has prepared the final account yet");

    const transfer = { amount: inr(150_000), paidOn: TODAY, reference: "NEFT-9" };
    await payments.at(FA, "post", id, "bills", `/${bill.id}/payments`, transfer);
    expect(await tick(id, "vendors_paid")).toBe(200);
    const waive = `/milestones/${last.id}/waive`;
    await payments.at(FA, "post", id, "payments", waive, { reason: "Settled in kind" });
    expect(await tick(id, "last_invoice")).toBe(200);

    expect((await account(FA, id, "reconciled", 0)).status).toBe(200);
    expect(await tick(id, "final_account")).toContain("waits for somebody to approve it");
    expect((await account(SA, id, "approved", 1)).status).toBe(200);
    expect(await tick(id, "final_account")).toBe(200);

    // A supplier's bill that comes after all opens both again, whoever ticked them.
    await payments.owe(id, { number: "MD-10", cost: inr(20_000), lineId });
    expect(await openOf(id, "vendors_paid")).toContain("MD-10");
    expect(await openOf(id, "final_account")).toContain("has changed since");
    const { settled }: ClosingList = (await on(PM, "get", id, "/closing-list")).body.data;
    expect(settled).toBe(1);
  });

  it("asks for the invoice of a part that was paid before it had one, until the family has it", async () => {
    const id = await over("Paid first");
    const part = await payments.add(id, { name: "To hold the dates" });
    expect((await payments.pay(id, part.id, 500_000)).status).toBe(201);
    const open = "“To hold the dates” has no invoice yet";
    expect(await tick(id, "last_invoice")).toBe(open);
    expect((await payments.invoice(id, part.id)).status).toBe(201);
    const { invoice } = await payments.milestone(id, part.id);
    await payments.attach(id, invoice?.id ?? "");
    expect(await openOf(id, "last_invoice"), "nobody has sent it").toBe(open);
    const send = `/invoices/${invoice?.id}/send`;
    expect((await payments.at(FA, "post", id, "payments", send)).status).toBe(200);
    expect(await openOf(id, "last_invoice")).toBeNull();
    expect(await tick(id, "last_invoice")).toBe(200);
    expect((await read(id)).now).toMatchObject({ billed: inr(500_000), owed: inr(0) });
  });

  it("isn’t approved, or enough to close on, while a bill that came since is on no line", async () => {
    const id = await over("Loose bill");
    expect((await account(FA, id, "reconciled", 0)).status).toBe(200);
    const bill = await payments.owe(id, { number: "MD-8", cost: inr(40_000) });
    const early = await account(SA, id, "approved", 1);
    expect([early.status, messageOf(early)]).toEqual([
      409,
      "Put bill MD-8 from Marigold Décor on a line of the budget first",
    ]);
    const { id: lineId } = await line(id);
    await payments.at(FA, "patch", id, "bills", `/${bill.id}`, { lineId });
    expect((await account(FA, id, "reconciled", 1)).status).toBe(200);
    expect((await account(SA, id, "approved", 2)).status).toBe(200);
    expect(await openOf(id, "final_account")).toBeNull();
    await payments.owe(id, { number: "MD-9", cost: inr(5_000) });
    expect(await openOf(id, "final_account")).toBe(
      "Marigold Décor’s bill MD-9 is on no line of the budget yet",
    );
  });

  it("loses no cost: a line that carries one stays in the budget", async () => {
    const id = await over("Cost on a line");
    const { id: lineId } = await line(id);
    const bill = await payments.owe(id, { cost: inr(40_000), lineId });
    const off = await payments.contracts.budget.at(SA, "delete", id, `/lines/${lineId}`);
    expect([off.status, messageOf(off)]).toEqual([
      409,
      "This line has costs on it. Take them off or move them to another line first.",
    ]);
    // One that was taken off before there was this rule leaves its bill on no line, and the account says so.
    const data = { deletedAt: new Date() };
    await payments.suite.prisma.budgetLine.update({ where: { id: lineId }, data });
    const { now, missing } = await read(id);
    expect([now.vendorCost, missing.bills]).toMatchObject([inr(0), [{ id: bill.id }]]);
    const { id: another } = await line(id);
    await payments.at(FA, "patch", id, "bills", `/${bill.id}`, { lineId: another });
    expect((await read(id)).now.vendorCost).toEqual(inr(40_000));
  });
});
