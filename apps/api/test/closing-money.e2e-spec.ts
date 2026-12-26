import type { ClosingKey, ClosingList } from "@ampm/core";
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

  it("AC-15.4: ticks nothing while a bill, an invoice or the account is open", async () => {
    const id = await payments.suite.wedding("Money");
    const data = { status: "closure" } as const;
    await payments.suite.prisma.weddingProject.update({ where: { id }, data });
    const last = await payments.add(id, { name: "The rest" });
    const line = await payments.contracts.budget.add(id, { side: "vendor" });
    const bill = await payments.owe(id, { number: "MD-9", cost: inr(150_000), lineId: line.id });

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
    await payments.owe(id, { number: "MD-10", cost: inr(20_000), lineId: line.id });
    expect(await openOf(id, "vendors_paid")).toContain("MD-10");
    expect(await openOf(id, "final_account")).toContain("has changed since");
    const { settled }: ClosingList = (await on(PM, "get", id, "/closing-list")).body.data;
    expect(settled).toBe(1);
  });
});
