import { indiaDate, indiaDay } from "@ampm/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { SA, startApprovals, type ApprovalsSuite } from "./approvals-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const PROPOSALS = "/consultancy-admin/proposals";
const YES = { decision: "approved" };
const inDays = (days: number) => indiaDay(indiaDate(new Date(), days));

/**
 * Asking a wedding's family about a hotel's proposal, and what their answer does (D-317): one exact version,
 * as many answers as the settings ask for (AC-09.3), and a new version that ends the old one's approval. What
 * their enquiry does to it is in approvals-enquiries.e2e-spec.ts.
 */
describe("Approvals of a wedding's hotel proposals (e2e)", () => {
  let suite: ApprovalsSuite;

  beforeAll(async () => {
    suite = await startApprovals("E2E-Approve");
  });
  afterEach(async () => suite.policy({}));
  afterAll(async () => suite.close());

  const proposal = (id: string) => suite.proposal(id);
  const share = (id: string, body?: object) => suite.tryShare(id, body);

  describe("asking", () => {
    it("asks about the one version that is shared, for as many days as the settings say", async () => {
      const { projectId, proposalId } = await suite.offer("Asks");
      const kiara = await suite.approver("asks-k", projectId);
      const asked = await suite.share(proposalId);
      expect(asked).toMatchObject({
        recordType: "hotel_proposal",
        recordId: proposalId,
        title: "The Lake Pavilion",
        versionNumber: 1,
        status: "submitted",
        answerBy: inDays(7),
        requiredDecisions: 1,
        decidedAt: null,
        replacedBy: null,
        wedding: { id: projectId },
        remindedAt: null,
        answers: [],
        approvers: [{ id: kiara.userId, hasAnswered: false }],
      });
      const theirs = await suite.familyReads(kiara, asked.id);
      expect(theirs).toMatchObject({ status: "submitted", canDecide: true });
      expect(theirs.approvers).toEqual([{ id: kiara.userId, name: expect.any(String) }]);
      expect(theirs).not.toHaveProperty("remindedAt");
      const audited = await suite.prisma.auditEvent.findFirstOrThrow({
        where: { entityType: "approval", entityId: asked.id, action: "create" },
      });
      expect(audited.projectId).toBe(projectId);
    });

    it("takes a day AMPM chooses, today up to the offer's last, and stops the usual one there", async () => {
      const { projectId, proposalId } = await suite.offer("Days", inDays(3));
      await suite.approver("days-k", projectId);
      for (const answerBy of [inDays(-1), inDays(4)]) {
        const refused = await share(proposalId, { answerBy });
        expect(refused.status, answerBy).toBe(400);
        expect(refused.body.error.details[0].path).toBe("answerBy");
      }
      expect((await proposal(proposalId)).status).toBe("draft");
      expect((await suite.share(proposalId)).answerBy).toBe(inDays(3));
      const chosen = await suite.offer("Chosen", inDays(9));
      await suite.approver("chosen-k", chosen.projectId);
      const asked = await suite.share(chosen.proposalId, { answerBy: inDays(5) });
      expect(asked.answerBy).toBe(inDays(5));
    });

    it("will not ask a family with too few people who may approve, nor on a held wedding", async () => {
      const { projectId, proposalId } = await suite.offer("Nobody");
      await suite.family("nobody-reads", projectId);
      const nobody = await share(proposalId);
      expect(nobody.status).toBe(409);
      expect(nobody.body.error.message).toContain("Nobody from the family can approve yet");
      await suite.approver("nobody-k", projectId);
      await suite.policy({ hotelProposalDecisions: 2 });
      expect((await share(proposalId)).body.error.message).toContain("only one can approve");
      await suite.policy({});
      const hold = { reason: "The family asked for time" };
      expect((await suite.call(SA, "post", `${WEDDINGS}/${projectId}/hold`, hold)).status).toBe(
        200,
      );
      const held = await share(proposalId);
      expect(held.status).toBe(409);
      expect(held.body.error.message).toContain("on hold");
      expect((await proposal(proposalId)).status).toBe("draft");
    });

    it("asks once when two people share the same version at once", async () => {
      const { projectId, proposalId } = await suite.offer("Twice");
      await suite.approver("twice-k", projectId);
      const both = await Promise.all([share(proposalId), share(proposalId)]);
      expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
      const asked = { recordId: proposalId };
      expect(await suite.prisma.approval.count({ where: asked })).toBe(1);
    });

    it("leaves a proposal on no wedding as it was: no approval, and no day to answer by", async () => {
      const enquiryId = await suite.enquiry(suite.otherAccountId, "rose-fort-jaipur");
      const id = await suite.draft(enquiryId);
      const refused = await share(id, { answerBy: inDays(3) });
      expect(refused.status).toBe(400);
      expect((await share(id)).status).toBe(200);
      expect(await suite.approvalOf(id)).toBeNull();
    });
  });

  describe("the answer", () => {
    it("settles the proposal with the first yes, and is given once", async () => {
      const { projectId, enquiryId, proposalId } = await suite.offer("Yes");
      const kiara = await suite.approver("yes-k", projectId);
      const dev = await suite.approver("yes-d", projectId);
      const { id } = await suite.share(proposalId);
      const said = await suite.answer(kiara, id, YES);
      expect(said.status).toBe(200);
      expect(said.body.data).toMatchObject({
        status: "approved",
        canDecide: false,
        answers: [{ approver: { id: kiara.userId }, decision: "approved", recordedByAmpm: false }],
      });
      expect(await proposal(proposalId)).toMatchObject({
        status: "accepted",
        decidedByUserId: kiara.userId,
      });
      for (const again of [kiara, dev]) {
        const refused = await suite.answer(again, id, YES);
        expect(refused.status).toBe(409);
        expect(refused.body.error.message).toContain("answered already");
      }
      const history = await suite.prisma.hotelEnquiryEvent.findMany({ where: { enquiryId } });
      expect(history.map(({ summary }) => summary)).toContain("Proposal version 1 accepted");
      const audited = await suite.prisma.auditEvent.findFirstOrThrow({
        where: { entityType: "approval", entityId: id, action: "approve" },
      });
      expect(audited).toMatchObject({ projectId, actorUserId: kiara.userId });
    });

    it("AC-09.3: needs both when the settings say two, and one of them can still send it back", async () => {
      await suite.policy({ hotelProposalDecisions: 2 });
      const first = await suite.offer("Both");
      const kiara = await suite.approver("both-k", first.projectId);
      const dev = await suite.approver("both-d", first.projectId);
      const { id } = await suite.share(first.proposalId);
      const one = (await suite.answer(kiara, id, YES)).body.data;
      expect(one).toMatchObject({ status: "submitted", requiredDecisions: 2, canDecide: false });
      expect((await proposal(first.proposalId)).status).toBe("shared");
      expect((await suite.familyReads(dev, id)).canDecide).toBe(true);
      expect((await suite.answer(dev, id, YES)).body.data.status).toBe("approved");
      expect((await proposal(first.proposalId)).status).toBe("accepted");

      const second = await suite.offer("Split");
      const asha = await suite.approver("split-a", second.projectId);
      const ravi = await suite.approver("split-r", second.projectId);
      const next = await suite.share(second.proposalId);
      await suite.answer(asha, next.id, YES);
      const change = { decision: "revision_requested", comment: "Ten rooms fewer, please" };
      expect((await suite.answer(ravi, next.id, change)).body.data.status).toBe(
        "revision_requested",
      );
      expect((await proposal(second.proposalId)).status).toBe("revision_requested");
      const said = { entityType: "hotel_proposal", entityId: second.proposalId } as const;
      const comments = await suite.prisma.comment.findMany({ where: said });
      expect(comments).toMatchObject([{ body: change.comment, authorUserId: ravi.userId }]);
    });

    it("counts two answers given at once in turn, so neither is lost", async () => {
      await suite.policy({ hotelProposalDecisions: 2 });
      const { projectId, proposalId } = await suite.offer("Race");
      const kiara = await suite.approver("race-k", projectId);
      const dev = await suite.approver("race-d", projectId);
      const { id } = await suite.share(proposalId);
      const said = await Promise.all([suite.answer(kiara, id, YES), suite.answer(dev, id, YES)]);
      expect(said.map(({ status }) => status)).toEqual([200, 200]);
      expect((await suite.staffReads(id)).status).toBe("approved");
      expect((await proposal(proposalId)).status).toBe("accepted");
    });

    it("wants to know what should change, or why not", async () => {
      const { projectId, proposalId } = await suite.offer("Words");
      const kiara = await suite.approver("words-k", projectId);
      const { id } = await suite.share(proposalId);
      for (const decision of ["revision_requested", "rejected"]) {
        const refused = await suite.answer(kiara, id, { decision, comment: "  " });
        expect(refused.status, decision).toBe(400);
        expect(refused.body.error.details[0].path).toBe("comment");
      }
      const no = { decision: "rejected", comment: "Too far from the temple" };
      expect((await suite.answer(kiara, id, no)).body.data.status).toBe("rejected");
      expect((await proposal(proposalId)).status).toBe("declined");
    });

    it("takes a yes from the page the family already has, through the same approval", async () => {
      const { projectId, proposalId } = await suite.offer("OldPage");
      const kiara = await suite.approver("old-k", projectId);
      const dev = await suite.family("old-d", projectId);
      const { id } = await suite.share(proposalId);
      const decide = ({ subject }: { subject: string }, decision: string) =>
        suite.call(subject, "post", `/consultancy/proposals/${proposalId}/decision`, { decision });
      expect((await decide(dev, "accepted")).status).toBe(403);
      const said = await decide(kiara, "accepted");
      expect(said.status).toBe(200);
      expect(said.body.data.status).toBe("accepted");
      expect(await suite.staffReads(id)).toMatchObject({
        status: "approved",
        answers: [{ approver: { id: kiara.userId } }],
      });
    });

    it("takes no yes to an offer that has ended, only a request for changes", async () => {
      const { projectId, proposalId } = await suite.offer("Ended", inDays(2));
      const kiara = await suite.approver("ended-k", projectId);
      const { id } = await suite.share(proposalId);
      const validUntil = new Date("2020-01-01");
      await suite.prisma.hotelProposal.update({ where: { id: proposalId }, data: { validUntil } });
      expect((await suite.answer(kiara, id, YES)).status).toBe(409);
      expect((await suite.staffReads(id)).answers).toEqual([]);
      const change = { decision: "revision_requested", comment: "Is it still possible?" };
      expect((await suite.answer(kiara, id, change)).status).toBe(200);
    });

    it("waits while the wedding is on hold", async () => {
      const { projectId, proposalId } = await suite.offer("Held");
      const kiara = await suite.approver("held-k", projectId);
      const { id } = await suite.share(proposalId);
      const move = (path: string, body?: object) =>
        suite.call(SA, "post", `${WEDDINGS}/${projectId}/${path}`, body);
      expect((await move("hold", { reason: "The family asked for time" })).status).toBe(200);
      expect((await suite.familyReads(kiara, id)).canDecide).toBe(false);
      expect((await suite.answer(kiara, id, YES)).status).toBe(409);
      expect((await move("resume")).status).toBe(200);
      expect((await suite.answer(kiara, id, YES)).status).toBe(200);
    });
  });

  describe("a new version", () => {
    it("and an answer at the same moment leave the proposal and its approval in step", async () => {
      const { projectId, proposalId } = await suite.offer("Crosses");
      const kiara = await suite.approver("crosses-k", projectId);
      const { id } = await suite.share(proposalId);
      const [said, revised] = await Promise.all([
        suite.answer(kiara, id, YES),
        suite.call(SA, "post", `${PROPOSALS}/${proposalId}/revise`),
      ]);
      // Whichever came first stands, and the other is told so.
      expect([said.status, revised.status].sort()).toEqual([expect.any(Number), 409]);
      const stands = [(await proposal(proposalId)).status, (await suite.staffReads(id)).status];
      expect(stands).toEqual(
        said.status === 200 ? ["accepted", "approved"] : ["superseded", "superseded"],
      );
    });

    it("ends the approval of the old one, answered or not, and asks again", async () => {
      const { projectId, proposalId } = await suite.offer("Again");
      const kiara = await suite.approver("again-k", projectId);
      const first = await suite.share(proposalId);
      const revise = (id: string) => suite.call(SA, "post", `${PROPOSALS}/${id}/revise`);
      const v2 = (await revise(proposalId)).body.data.id as string;
      expect(await suite.staffReads(first.id)).toMatchObject({
        status: "superseded",
        replacedBy: null,
      });
      const late = await suite.answer(kiara, first.id, YES);
      expect(late.status).toBe(409);
      expect(late.body.error.message).toContain("no longer waiting");

      const second = await suite.share(v2);
      expect(second).toMatchObject({ versionNumber: 2, status: "submitted", answers: [] });
      expect((await suite.familyReads(kiara, first.id)).replacedBy).toBe(second.id);
      expect((await suite.answer(kiara, first.id, YES)).body.error.message).toContain(
        "newer version",
      );
      const change = { decision: "revision_requested", comment: "One night more" };
      expect((await suite.answer(kiara, second.id, change)).status).toBe(200);
      const v3 = (await revise(v2)).body.data.id as string;
      const kept = await suite.staffReads(second.id);
      expect(kept.status).toBe("superseded");
      expect(kept.decidedAt).not.toBeNull();
      expect(kept.answers).toHaveLength(1);

      // Settled, but counted nowhere: what the family decided is what no newer version replaced.
      const listed = async (state: string): Promise<string[]> => {
        const path = `/approvals-admin/approvals?projectId=${projectId}&state=${state}`;
        const { items } = (await suite.call(SA, "get", path)).body.data;
        return items.map((approval: { id: string }) => approval.id);
      };
      expect(await listed("settled")).toEqual([second.id, first.id]);
      expect(await listed("decided")).toEqual([]);
      expect((await suite.share(v3)).versionNumber).toBe(3);
    });
  });
});
