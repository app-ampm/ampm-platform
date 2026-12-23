import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";

/** What it costs AMPM in the suite's proposals, which no family may ever read. */
const COST = 4_200_000;

/**
 * What stands behind a line (TW-37, D-323): the hotel's proposal it was made from, each time the family was
 * asked about it, and what Finance corrected afterwards.
 */
describe("What stands behind a line of the budget (e2e)", () => {
  let budget: BudgetSuite;

  beforeAll(async () => {
    budget = await startBudget("E2E-BudgetBehind");
  });
  afterAll(async () => budget.suite.close());

  const open = (subject: string, id: string) => budget.at(subject, "get", id, "/proposals");
  const put = (subject: string, id: string, proposalId: string, key = "venue_and_rooms") =>
    budget.at(subject, "post", id, "/proposals", { proposalId, categoryId: budget.category(key) });
  const history = (subject: string, id: string, lineId: string) =>
    budget.at(subject, "get", id, `/lines/${lineId}/history`);

  describe("a proposal the family accepted", () => {
    it("becomes one line, approved at the price they said yes to, and costs what it costs AMPM", async () => {
      const { projectId, enquiryId, proposalId } = await budget.suite.offer("Palace");
      const kiara = await budget.suite.approver("palace-k", projectId);
      const approval = await budget.suite.share(proposalId);
      expect((await open(PM, projectId)).body.data.items).toEqual([]);
      expect((await put(PM, projectId, proposalId)).status).toBe(404);

      await budget.suite.answer(kiara, approval.id, { decision: "approved" });
      const { items } = (await open(PM, projectId)).body.data;
      expect(items).toMatchObject([{ id: proposalId, versionNumber: 1, amount: inr(5_000_000) }]);

      const made = await put(PM, projectId, proposalId);
      expect(made.status, JSON.stringify(made.body)).toBe(201);
      expect(made.body.data).toMatchObject({
        title: items[0].hotel.name,
        category: { name: "Venue and rooms" },
        side: "hotel",
        status: "approved",
        clientVisible: true,
        estimate: inr(5_000_000),
        approved: inr(5_000_000),
        agreed: inr(5_000_000),
        asked: null,
        proposal: { enquiryId, versionNumber: 1, amount: inr(5_000_000) },
      });
      expect(JSON.stringify(made.body)).not.toContain(String(COST));
      expect(await budget.line(projectId, made.body.data.id)).toMatchObject({
        cost: inr(COST),
        margin: inr(800_000),
        marginPercent: 16,
      });

      expect((await open(PM, projectId)).body.data.items).toEqual([]);
      expect((await put(PM, projectId, proposalId)).status).toBe(409);
      const theirs = await budget.theirs(kiara, projectId);
      expect(theirs.total.approved).toEqual(inr(5_000_000));
      expect(JSON.stringify(theirs)).not.toContain(String(COST));
    });

    it("can be asked about again at another price, and Finance can correct it", async () => {
      const { projectId, proposalId } = await budget.suite.offer("Again");
      const kiara = await budget.suite.approver("again-k", projectId);
      const approval = await budget.suite.share(proposalId);
      await budget.suite.answer(kiara, approval.id, { decision: "approved" });
      const line = (await put(FA, projectId, proposalId)).body.data;
      const correction = { approved: inr(4_900_000), reason: "A room fewer" };
      const at = `/lines/${line.id}`;
      expect((await budget.at(FA, "post", projectId, `${at}/correction`, correction)).status).toBe(
        200,
      );
      expect(await budget.line(projectId, line.id)).toMatchObject({
        approved: inr(4_900_000),
        agreed: inr(5_000_000),
      });
      await budget.at(PM, "patch", projectId, at, { estimate: inr(5_500_000) });
      await budget.settle(projectId, line, kiara);
      expect(await budget.line(projectId, line.id)).toMatchObject({
        approved: inr(5_500_000),
        agreed: inr(5_500_000),
        asked: { versionNumber: 1 },
      });
      // Their yes to the hotel stays: it is what the wedding goes ahead on.
      expect(await budget.suite.staffReads(approval.id)).toMatchObject({ status: "approved" });
    });

    it("is for those who may add a line, on the wedding it was made for", async () => {
      const { projectId, proposalId } = await budget.suite.offer("Whose");
      const kiara = await budget.suite.approver("whose-k", projectId);
      const approval = await budget.suite.share(proposalId);
      await budget.suite.answer(kiara, approval.id, { decision: "approved" });
      const elsewhere = await budget.suite.wedding("Not theirs");
      expect((await put(SA, elsewhere, proposalId)).status).toBe(404);
      for (const who of [HT, kiara.subject]) {
        expect((await open(who, projectId)).status, who).toBe(404);
        expect((await put(who, projectId, proposalId)).status, who).toBe(404);
      }
      const gone = await budget.at(SA, "post", projectId, "/proposals", {
        proposalId,
        categoryId: proposalId,
      });
      expect(gone.status).toBe(400);
    });
  });

  describe("a line's history", () => {
    it("tells each time the family was asked, what they said, and what Finance corrected and why", async () => {
      const id = await budget.suite.wedding("History");
      const kiara = await budget.suite.approver("history-k", id);
      const line = await budget.add(id, { side: "vendor", description: "White lilies" });
      await budget.settle(id, line, kiara, "rejected");
      const change = { estimate: inr(80_000), description: "Marigolds" };
      await budget.at(PM, "patch", id, `/lines/${line.id}`, change);
      await budget.settle(id, line, kiara);
      const correction = { approved: inr(75_000), reason: "They paid the florist a part" };
      await budget.at(FA, "post", id, `/lines/${line.id}/correction`, correction);

      const { status, body } = await history(PM, id, line.id);
      expect(status, JSON.stringify(body)).toBe(200);
      expect(body.data.asks).toMatchObject([
        { versionNumber: 2, status: "approved", amount: inr(80_000) },
        { versionNumber: 1, status: "superseded", amount: inr(100_000) },
      ]);
      expect(body.data.asks[1].answers).toMatchObject([{ decision: "rejected" }]);
      expect(body.data.corrections).toMatchObject([
        { from: inr(80_000), to: inr(75_000), reason: correction.reason },
      ]);

      const theirs = await budget.suite.call(
        kiara.subject,
        "get",
        `/projects/weddings/${id}/budget/lines/${line.id}`,
      );
      expect(theirs.status, JSON.stringify(theirs.body)).toBe(200);
      expect(theirs.body.data).toMatchObject({
        line: { title: "Flowers", approved: inr(75_000), status: "approved" },
        asks: [
          { description: "Marigolds", approval: { versionNumber: 2, amount: inr(80_000) } },
          { description: "White lilies", approval: { versionNumber: 1 } },
        ],
      });
      // Why Finance changed it, and who writes AMPM's side of it, are not the family's to read.
      expect(JSON.stringify(theirs.body)).not.toContain(correction.reason);
    });

    it("is read by whoever reads the line, and by nobody else", async () => {
      const id = await budget.suite.wedding("Reach");
      const kiara = await budget.suite.approver("reach-k", id);
      const stranger = await budget.suite.family("reach-s", await budget.suite.wedding("Other"));
      const line = await budget.add(id, { side: "vendor" });
      expect((await history(HT, id, line.id)).status).toBe(404);
      expect((await history(kiara.subject, id, line.id)).status).toBe(404);
      const own = (who: string) =>
        budget.suite.call(who, "get", `/projects/weddings/${id}/budget/lines/${line.id}`);
      // Not shared with them yet.
      expect((await own(kiara.subject)).status).toBe(404);
      await budget.at(PM, "post", id, "/sharing", { lineIds: [line.id], clientVisible: true });
      const shared = await own(kiara.subject);
      expect(shared.body.data).toMatchObject({ line: { title: "Flowers" }, asks: [] });
      expect((await own(stranger.subject)).status).toBe(404);
    });
  });
});
