import { indiaDate, indiaDay } from "@ampm/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";
import { auditsOf } from "./functions-suite.js";

const inDays = (days: number) => indiaDay(indiaDate(new Date(), days));

/**
 * The family's yes to a line of the budget (D-322): what locks its amount (AC-36.2), what takes the place of
 * an amount they agreed to, and who hears of it.
 */
describe("What a family approves of its budget (e2e)", () => {
  let budget: BudgetSuite;

  beforeAll(async () => {
    budget = await startBudget("E2E-BudgetYes");
  });
  afterEach(async () => budget.suite.policy({}));
  afterAll(async () => budget.suite.close());

  /** A wedding with one line of its budget and somebody who may approve it. */
  async function start(name: string, extra: object = {}) {
    const id = await budget.suite.wedding(name);
    const kiara = await budget.suite.approver(`${name}-k`.toLowerCase(), id);
    return { id, kiara, line: await budget.add(id, extra) };
  }
  const change = (id: string, lineId: string, body: object, subject = PM) =>
    budget.at(subject, "patch", id, `/lines/${lineId}`, body);
  const correct = (subject: string, id: string, lineId: string, minor = 90_000) =>
    budget.at(subject, "post", id, `/lines/${lineId}/correction`, {
      approved: inr(minor),
      reason: "The family paid part of it directly",
    });
  const takeBack = (id: string, lineId: string) =>
    budget.at(PM, "delete", id, `/lines/${lineId}/approval`);
  const heard = async (userId: string, entityId: string) => {
    const where = { recipientId: userId, channel: "in_app" as const, entityId };
    const rows = await budget.suite.prisma.notification.findMany({ where, orderBy: { id: "asc" } });
    return rows.map(({ templateKey }) => templateKey);
  };

  it("asks about the amount as it stands, shows the line, and locks it with their yes", async () => {
    const { id, kiara, line } = await start("Locks", { cost: inr(80_000) });
    const asked = await budget.ask(id, [line.id], { answerBy: inDays(4) });
    expect(asked.status, JSON.stringify(asked.body)).toBe(200);
    const waiting = (await budget.theirs(kiara, id)).lines[0];
    expect(waiting).toMatchObject({ status: "proposed", approved: null });
    const approvalId = waiting?.waitingApprovalId ?? "";
    expect(await budget.suite.familyReads(kiara, approvalId)).toMatchObject({
      recordType: "budget_line",
      title: "Flowers",
      amount: inr(100_000),
      answerBy: inDays(4),
      opens: { entityType: "budget_line", entityId: line.id },
      canDecide: true,
    });
    expect((await budget.suite.answer(kiara, approvalId, { decision: "approved" })).status).toBe(
      200,
    );
    expect(await budget.line(id, line.id)).toMatchObject({
      status: "approved",
      approved: inr(100_000),
      agreed: inr(100_000),
      margin: inr(20_000),
    });
    const { costs } = await budget.costs(PM, id);
    expect(costs?.total).toEqual({
      cost: inr(80_000),
      spent: inr(0),
      margin: inr(20_000),
      marginPercent: 20,
      uncosted: 0,
    });
    const actions = (await auditsOf(budget.suite, line.id)).map(({ action }) => action);
    expect(actions).toEqual(["create", "share", "approve"]);
  });

  it("AC-36.2: refuses everyone but Finance the approved amount, and marks Finance's as an override", async () => {
    const { id, kiara, line } = await start("Override", { side: "hotel" });
    expect((await correct(FA, id, line.id)).status).toBe(409);
    await budget.settle(id, line, kiara);
    // No edit of a line carries it at all.
    expect((await change(id, line.id, { approved: inr(1) })).status).toBe(400);
    for (const subject of [PM, SA, HT]) {
      const refused = await correct(subject, id, line.id);
      expect(refused.status, subject).toBe(409);
      expect(refused.body.error.message).toContain("locked");
    }
    const corrected = await correct(FA, id, line.id);
    expect(corrected.body.data).toMatchObject({ approved: inr(90_000), agreed: inr(100_000) });
    // What was planned was what they agreed to, so it is put right with it and nothing is left to ask.
    expect(corrected.body.data.estimate).toEqual(inr(90_000));
    expect((await budget.ask(id, [line.id])).status).toBe(409);
    expect((await budget.theirs(kiara, id)).total.approved).toEqual(inr(90_000));
    const audited = await auditsOf(budget.suite, line.id);
    expect(audited.at(-1)).toMatchObject({
      action: "update",
      beforeJson: { approvedAmount: "1000.00" },
      afterJson: {
        approvedAmount: "900.00",
        estimateAmount: "900.00",
        override: true,
        reason: "The family paid part of it directly",
      },
    });
  });

  it("leaves a plan the team has moved since as it is when Finance corrects the approved amount", async () => {
    const { id, kiara, line } = await start("Replanned");
    await budget.settle(id, line, kiara);
    await change(id, line.id, { estimate: inr(120_000) });
    const corrected = await correct(FA, id, line.id);
    expect(corrected.body.data).toMatchObject({ approved: inr(90_000), estimate: inr(120_000) });
    expect((await budget.ask(id, [line.id])).status).toBe(200);
  });

  it("keeps the question as it was put while they decide, and lets AMPM take it back", async () => {
    const { id, kiara, line } = await start("Back");
    await budget.ask(id, [line.id]);
    expect((await change(id, line.id, { estimate: inr(5) })).status).toBe(409);
    expect((await change(id, line.id, { cost: inr(5), internalNotes: "Hm" })).status).toBe(200);
    expect((await budget.ask(id, [line.id])).status).toBe(409);
    expect((await budget.at(SA, "delete", id, `/lines/${line.id}`)).status).toBe(409);
    const hide = { lineIds: [line.id], clientVisible: false };
    expect((await budget.at(PM, "post", id, "/sharing", hide)).status).toBe(409);
    const approvalId = (await budget.line(id, line.id)).asked?.approvalId ?? "";
    expect((await takeBack(id, line.id)).body.data).toMatchObject({ status: "draft" });
    expect((await takeBack(id, line.id)).status).toBe(409);
    expect(await budget.suite.staffReads(approvalId)).toMatchObject({
      status: "superseded",
      replacedBy: null,
    });
    const late = await budget.suite.answer(kiara, approvalId, { decision: "approved" });
    expect(late.status).toBe(409);
  });

  it("goes back to a draft on a no, and asks again with the new amount in the old one's place", async () => {
    const { id, kiara, line } = await start("No");
    await budget.settle(id, line, kiara, "rejected");
    const refused = await budget.line(id, line.id);
    expect(refused).toMatchObject({ status: "draft", approved: null, asked: { versionNumber: 1 } });
    await change(id, line.id, { estimate: inr(70_000) });
    await budget.settle(id, line, kiara);
    const agreed = await budget.line(id, line.id);
    expect(agreed).toMatchObject({ approved: inr(70_000), asked: { versionNumber: 2 } });
    const first = await budget.suite.staffReads(refused.asked?.approvalId ?? "");
    expect(first.replacedBy).toBe(agreed.asked?.approvalId);
  });

  it("lets an amount they agreed to stand until they agree to another", async () => {
    const { id, kiara, line } = await start("Stands");
    await budget.settle(id, line, kiara);
    expect((await budget.ask(id, [line.id])).status).toBe(409);
    await change(id, line.id, { estimate: inr(130_000) });
    await budget.settle(id, line, kiara, "revision_requested");
    const still = await budget.line(id, line.id);
    expect(still).toMatchObject({ status: "approved", approved: inr(100_000) });
    const [first] = await budget.suite.prisma.budgetLineVersion.findMany({
      where: { budgetLineId: line.id },
      orderBy: { versionNumber: "asc" },
    });
    expect((await budget.suite.staffReads(first?.approvalId ?? "")).status).toBe("approved");
    await budget.settle(id, line, kiara);
    const now = await budget.line(id, line.id);
    expect(now).toMatchObject({ approved: inr(130_000), asked: { versionNumber: 3 } });
    expect((await budget.suite.staffReads(first?.approvalId ?? "")).replacedBy).toBe(
      now.asked?.approvalId,
    );
  });

  it("asks about several lines or about none, in one message, and tells whoever asked the answer", async () => {
    const { id, kiara, line } = await start("Several");
    const unpriced = await budget.add(id, { title: "Coaches", estimate: null });
    const refused = await budget.ask(id, [line.id, unpriced.id]);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("Coaches");
    expect((await budget.line(id, line.id)).status).toBe("draft");
    await change(id, unpriced.id, { estimate: inr(40_000) });
    expect((await budget.ask(id, [line.id, unpriced.id])).status).toBe(200);
    // About the wedding, not either line, so it opens everything that waits for them.
    expect(await heard(kiara.userId, id)).toEqual(["approval.requested"]);
    const approvalId = (await budget.line(id, line.id)).asked?.approvalId ?? "";
    await budget.suite.answer(kiara, approvalId, { decision: "approved" });
    expect(await heard(await budget.suite.userId(PM), id)).toContain("budget.answered");
  });

  it("asks as many of the family as the settings say, and lets Finance ask too", async () => {
    const { id, kiara, line } = await start("Both");
    await budget.suite.policy({ budgetLineDecisions: 2 });
    expect((await budget.ask(id, [line.id])).status).toBe(409);
    const dev = await budget.suite.approver("both-d", id);
    const byFinance = await budget.at(FA, "post", id, "/approvals", { lineIds: [line.id] });
    expect(byFinance.status).toBe(200);
    const approvalId = (await budget.line(id, line.id)).asked?.approvalId ?? "";
    await budget.suite.answer(kiara, approvalId, { decision: "approved" });
    expect((await budget.line(id, line.id)).status).toBe("proposed");
    await budget.suite.answer(dev, approvalId, { decision: "approved" });
    expect((await budget.line(id, line.id)).status).toBe("approved");
    expect((await budget.at(HT, "post", id, "/approvals", { lineIds: [line.id] })).status).toBe(
      404,
    );
  });

  it("settles once when two answers, or an answer and a take-back, meet", async () => {
    const { id, kiara, line } = await start("Race");
    await budget.ask(id, [line.id]);
    const approvalId = (await budget.line(id, line.id)).asked?.approvalId ?? "";
    const yes = { decision: "approved" };
    const both = await Promise.all([
      budget.suite.answer(kiara, approvalId, yes),
      takeBack(id, line.id),
    ]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    const { status, approved } = await budget.line(id, line.id);
    const answered = both[0]?.status === 200;
    expect({ status, approved }).toEqual(
      answered
        ? { status: "approved", approved: inr(100_000) }
        : { status: "draft", approved: null },
    );
  });
});
