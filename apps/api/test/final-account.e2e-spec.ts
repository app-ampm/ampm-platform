import type { FinalAccount } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr, PM, SA } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { auditsOf } from "./functions-suite.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const FLAGS = "/admin/configurations/feature.flags";
const RULE = "/admin/configurations/finance.final_account";

/** What a wedding came to in the end (TW-84, AC-15.4, D-426). */
describe("The final account of a wedding (e2e)", () => {
  let payments: PaymentsSuite;
  let farah: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Final");
    await weddingDay(true);
    farah = await payments.suite.staff("fin-f", "finance");
  });
  afterAll(async () => {
    await twoPeople(true);
    await payments.suite.close();
  });

  const set = async (path: string, value: object) => {
    const res = await payments.suite.call(SA, "put", path, { value });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const weddingDay = (on: boolean) =>
    set(FLAGS, { weddings: true, ...(on ? { wedding_day: true } : {}) });
  const twoPeople = (secondPerson: boolean) => set(RULE, { secondPerson });

  const at = (
    subject: string,
    method: "get" | "put" | "post",
    id: string,
    path = "",
    body?: object,
  ) => payments.suite.call(subject, method, `${WEDDINGS}/${id}/final-account${path}`, body);
  const read = async (id: string): Promise<FinalAccount> => {
    const res = await at(FA, "get", id);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  /** Moves the account as it stands now. */
  const move = async (subject: string, id: string, status: string, extra: object = {}) =>
    at(subject, "put", id, "/status", { status, version: (await read(id)).version, ...extra });
  const moved = async (subject: string, id: string, status: string, extra?: object) => {
    const res = await move(subject, id, status, extra);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as FinalAccount;
  };
  const told = (res: request.Response) => [res.status, res.body.error?.message];

  /** A wedding that is being closed, unless told where else it stands. */
  const over = async (name: string, status: "live" | "closure" = "closure") => {
    const id = await payments.suite.wedding(name);
    await payments.suite.prisma.weddingProject.update({ where: { id }, data: { status } });
    return id;
  };
  /** A supplier's bill on a line of the budget of its own. */
  const owe = async (id: string, side: "hotel" | "vendor", minor: number) => {
    const line = await payments.contracts.budget.add(id, { side });
    const supplier =
      side === "hotel"
        ? { party: "hotel", hotelId: await payments.contracts.hotel(id) }
        : { party: "vendor", name: "Marigold Décor" };
    return payments.owe(id, { supplier, cost: inr(minor), lineId: line.id });
  };

  it("AC-15.4: adds up the invoices, the payments and the costs, and what is left of them", async () => {
    const id = await over("Totals");
    const first = await payments.sent(id, { amount: inr(500_000) });
    const second = await payments.sent(id, { amount: inr(300_000) });
    await payments.pay(id, first.id, 500_000);
    await payments.pay(id, second.id, 100_000);
    const rooms = await owe(id, "hotel", 200_000);
    const flowers = await owe(id, "vendor", 150_000);
    const transfer = { amount: inr(150_000), paidOn: TODAY, reference: "NEFT-1" };
    await payments.at(FA, "post", id, "bills", `/${flowers.id}/payments`, transfer);
    const travel = await payments.contracts.budget.add(id, { title: "The team’s travel" });
    const cost = { description: "Taxis", amount: inr(10_000), incurredAt: TODAY };
    const path = `/lines/${travel.id}/cost-entries`;
    expect((await payments.contracts.budget.at(FA, "post", id, path, cost)).status).toBe(201);

    const account = await read(id);
    expect(account).toMatchObject({ status: "draft", kept: null, hasMoved: false, version: 0 });
    expect(account.missing).toEqual({ milestones: [], bills: [] });
    expect(account.now).toEqual({
      ...{ agreed: inr(0), billed: inr(800_000), paid: inr(600_000), owed: inr(200_000) },
      ...{ hotelCost: inr(200_000), vendorCost: inr(150_000), otherCost: inr(10_000) },
      ...{ cost: inr(360_000), margin: inr(440_000), marginPercent: 55 },
    });
    expect(account.unpaid).toMatchObject([{ id: rooms.id, rest: inr(200_000) }]);
  });

  it("counts of a milestone AMPM let go only what was paid on it", async () => {
    const id = await over("Let go");
    const part = await payments.sent(id, { amount: inr(500_000) });
    await payments.pay(id, part.id, 200_000);
    const path = `/milestones/${part.id}/waive`;
    const waived = await payments.at(FA, "post", id, "payments", path, { reason: "Rained out" });
    expect(waived.status, JSON.stringify(waived.body)).toBe(200);
    const { now, missing } = await read(id);
    expect(now).toMatchObject({ billed: inr(200_000), paid: inr(200_000), owed: inr(0) });
    expect(missing.milestones).toEqual([]);
  });

  it("isn’t prepared before the wedding is over, or while something is missing", async () => {
    const id = await over("Missing", "live");
    const early = await move(FA, id, "reconciled");
    expect(told(early)).toEqual([409, expect.stringContaining("Start closing the wedding first")]);
    await payments.suite.prisma.weddingProject.update({
      where: { id },
      data: { status: "closure" },
    });
    const milestone = await payments.add(id, { name: "The rest" });
    const bill = await payments.owe(id, { number: "MD-7" });
    expect((await read(id)).missing).toMatchObject({
      milestones: [{ id: milestone.id, name: "The rest" }],
      bills: [{ id: bill.id, supplier: "Marigold Décor", number: "MD-7", amount: bill.cost }],
    });
    const uninvoiced = await move(FA, id, "reconciled");
    expect(told(uninvoiced)).toEqual([409, expect.stringContaining("no invoice for “The rest”")]);
    await payments.at(FA, "post", id, "payments", `/milestones/${milestone.id}/waive`, {
      reason: "Settled in kind",
    });
    const loose = await move(FA, id, "reconciled");
    expect(told(loose)).toEqual([
      409,
      expect.stringContaining("Put bill MD-7 from Marigold Décor"),
    ]);
    const line = await payments.contracts.budget.add(id, { side: "vendor" });
    await payments.at(FA, "patch", id, "bills", `/${bill.id}`, { lineId: line.id });
    expect((await moved(FA, id, "reconciled")).kept).toMatchObject({ vendorCost: bill.cost });
  });

  it("is prepared by one person and approved by another, and each is told", async () => {
    const id = await over("Two people");
    const fa = await payments.suite.userId(FA);
    const pm = await payments.suite.userId(PM);
    const prepared = await moved(FA, id, "reconciled");
    expect(prepared).toMatchObject({ status: "reconciled", prepared: { by: { id: fa } } });
    expect(told(await move(FA, id, "reconciled"))).toEqual([
      409,
      "This account waits for a yes already",
    ]);
    expect(await payments.heard(farah.userId, id)).toContain("final_account.prepared");
    expect(await payments.heard(fa, id)).not.toContain("final_account.prepared");
    expect(told(await move(FA, id, "approved"))).toEqual([
      409,
      "You prepared this account, so somebody else approves it",
    ]);
    expect((await move(PM, id, "approved")).status).toBe(403);
    const stale = { status: "approved", version: 0 };
    expect((await at(farah.subject, "put", id, "/status", stale)).status).toBe(409);
    const approved = await moved(farah.subject, id, "approved");
    expect(approved).toMatchObject({ status: "approved", approved: { by: { id: farah.userId } } });
    expect(await payments.heard(fa, id)).toContain("final_account.approved");
    expect(await payments.heard(pm, id)).toContain("final_account.approved");

    const { id: accountId } = await payments.suite.prisma.projectFinalAccount.findUniqueOrThrow({
      where: { projectId: id },
      select: { id: true },
    });
    expect(await auditsOf(payments.suite, accountId)).toMatchObject([
      { action: "update", afterJson: { status: "reconciled", totalClientBilled: "0.00" } },
      { action: "approve", afterJson: { status: "approved" } },
    ]);
  });

  it("is approved by whoever prepared it where AMPM says that one person may", async () => {
    const id = await over("One person");
    await moved(FA, id, "reconciled");
    await twoPeople(false);
    expect(await moved(FA, id, "approved")).toMatchObject({ needsSecondPerson: false });
    await twoPeople(true);
  });

  it("goes back with a reason, by the Project Manager only while nobody approved it", async () => {
    const id = await over("Sent back");
    const pm = await payments.suite.userId(PM);
    await moved(PM, id, "reconciled");
    expect((await move(FA, id, "draft")).status).toBe(400);
    const reason = "The decorator’s bill is missing";
    const back = await moved(FA, id, "draft", { reason });
    expect(back).toMatchObject({ status: "draft", kept: null, prepared: null });
    expect(back.returned).toMatchObject({ reason });
    expect(await payments.heard(pm, id)).toContain("final_account.returned");
    expect((await moved(PM, id, "reconciled")).returned).toBeNull();
    await moved(FA, id, "approved");
    expect((await move(PM, id, "draft", { reason })).status).toBe(403);
    expect((await moved(FA, id, "draft", { reason })).approved).toBeNull();
    expect((await move(FA, id, "approved")).status).toBe(409);
  });

  it("says when another cost came since, and is then prepared again and approved again", async () => {
    const id = await over("Late bill");
    const part = await payments.sent(id, { amount: inr(500_000) });
    await moved(FA, id, "reconciled");
    await moved(farah.subject, id, "approved");
    // What the family pays later is in the invoices already.
    await payments.pay(id, part.id, 500_000);
    expect((await read(id)).hasMoved).toBe(false);
    expect(told(await move(FA, id, "reconciled"))[1]).toBe("This account is approved already");

    await owe(id, "vendor", 40_000);
    const late = await read(id);
    expect(late).toMatchObject({ status: "approved", hasMoved: true });
    expect(late.kept).toMatchObject({ vendorCost: inr(0) });
    const again = await moved(PM, id, "reconciled");
    expect(again).toMatchObject({ status: "reconciled", hasMoved: false, approved: null });
    expect(again.kept).toMatchObject({ paid: inr(500_000), vendorCost: inr(40_000) });
    await owe(id, "vendor", 5_000);
    expect(told(await move(farah.subject, id, "approved"))).toEqual([
      409,
      "An invoice or a cost has changed since. Prepare the account again.",
    ]);
    await moved(FA, id, "reconciled");
    await moved(farah.subject, id, "approved");
  });

  it("is Finance’s, the Super Admin’s and the Project Manager’s alone, and not there without the switch", async () => {
    const id = await over("Readers");
    const { suite } = payments;
    for (const role of ["hospitality", "vendor_coordinator", "creative", "rsvp_team", "sales"]) {
      const { subject } = await suite.staff(`fin-${role}`, role, id);
      expect((await at(subject, "get", id)).status, role).toBe(404);
    }
    const kiara = await suite.approver("fin-k", id);
    expect((await at(kiara.subject, "get", id)).status).toBe(404);
    expect((await at(PM, "get", id)).status).toBe(200);
    expect((await at(SA, "get", id)).status).toBe(200);
    expect(await payments.audit("final_account", id)).toEqual(["restricted_read"]);
    const elsewhere = await suite.staff("fin-pm", "project_manager");
    expect((await at(elsewhere.subject, "get", id)).status).toBe(404);
    await weddingDay(false);
    expect((await at(FA, "get", id)).status).toBe(404);
    await weddingDay(true);
  });

  it("gives the family its closing statement once it is approved, and nothing else of it", async () => {
    const id = await over("Statement");
    const { suite } = payments;
    const kiara = await suite.approver("fin-s", id);
    const theirs = `/projects/weddings/${id}/closing-statement`;
    const standing = async () => (await suite.call(kiara.subject, "get", theirs)).body.data;
    const link = (subject: string) => suite.call(subject, "post", `${theirs}/link`);
    await payments.sent(id, { amount: inr(500_000) });
    await owe(id, "vendor", 40_000);
    expect(told(await at(FA, "post", id, "/statement/link"))[0]).toBe(409);
    await moved(FA, id, "reconciled");
    expect((await at(PM, "post", id, "/statement/link")).status).toBe(201);
    expect(await standing()).toEqual({ isReady: false });
    expect((await link(kiara.subject)).status).toBe(404);
    await moved(farah.subject, id, "approved");
    expect(await standing()).toEqual({ isReady: true });
    const given = await link(kiara.subject);
    expect(given.status, JSON.stringify(given.body)).toBe(201);
    const file = await request(suite.app.getHttpServer()).get(given.body.data.url as string);
    expect([file.status, file.headers["content-type"]]).toEqual([200, "application/pdf"]);
    // A cost of AMPM's is nothing of theirs; another invoice makes it another statement than was approved.
    await owe(id, "vendor", 5_000);
    expect(await standing()).toEqual({ isReady: true });
    await payments.sent(id, { amount: inr(20_000) });
    expect(await standing()).toEqual({ isReady: false });
    expect((await link(kiara.subject)).status).toBe(404);
    const elsewhere = await suite.wedding("Elsewhere");
    const stranger = (await suite.family("fin-x", elsewhere)).subject;
    for (const subject of [stranger, SA, PM, "local:demo"]) {
      expect((await link(subject)).status, subject).toBe(404);
    }
  });
});
