import type { ApprovalCounts, WeddingApprovalStanding } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ApprovalReminders } from "../src/modules/approvals/approval-reminders.service.js";
import { PM, SA, startApprovals, type ApprovalsSuite } from "./approvals-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const DAY_MS = 24 * 60 * 60 * 1000;
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };

/**
 * A wedding's approvals taken together (TW-43, permission-matrix §7, D-318): how they stand, the reminder the
 * team sends, and the wedding moving on to getting ready once its key approvals are in.
 */
describe("A wedding's approvals together (e2e)", () => {
  let suite: ApprovalsSuite;

  beforeAll(async () => {
    suite = await startApprovals("E2E-ApprTrack");
  });
  afterAll(async () => suite.close());

  const path = (projectId: string) => `/approvals-admin/weddings/${projectId}`;
  const standing = async (projectId: string): Promise<WeddingApprovalStanding> => {
    const res = await suite.call(SA, "get", path(projectId));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const remind = (subject: string, projectId: string) =>
    suite.call(subject, "post", `${path(projectId)}/reminder`);
  const move = (subject: string, projectId: string, verb: string) =>
    suite.call(subject, "post", `${WEDDINGS}/${projectId}/${verb}`);
  const askedAgain = ({ userId }: Login, entityId: string) =>
    suite.prisma.notification.count({
      where: {
        recipientId: userId,
        entityId,
        channel: "in_app",
        templateKey: "approval.asked_again",
      },
    });
  /** As if AMPM had asked `days` ago. */
  const askedDaysAgo = (id: string, days: number) =>
    suite.prisma.approval.update({
      where: { id },
      data: { requestedAt: new Date(Date.now() - days * DAY_MS) },
    });

  it("CP-35: shows the family who asked and who may answer, and counts what they decided", async () => {
    const { projectId, proposalId } = await suite.offer("Together");
    const kiara = await suite.approver("tog-k", projectId);
    const dev = await suite.approver("tog-d", projectId);
    const reader = await suite.family("tog-r", projectId);
    const { id } = await suite.share(proposalId);
    const asked = await suite.familyReads(kiara, id);
    expect(asked.requestedBy).toEqual({ id: expect.any(String), name: expect.any(String) });
    expect(asked.approvers.map((person) => person.id).sort()).toEqual(
      [kiara.userId, dev.userId].sort(),
    );
    expect(asked).toHaveProperty("pictureUrl");
    expect((await suite.staffReads(id)).opens.entityType).toBe("hotel_enquiry");

    const counts = async (): Promise<ApprovalCounts> =>
      (await suite.call(reader.subject, "get", "/approvals/counts")).body.data;
    const none = { waiting: 0, approved: 0, changesAsked: 0, declined: 0 };
    expect(await counts()).toEqual({ ...none, waiting: 1 });
    expect((await suite.answer(kiara, id, YES)).status).toBe(200);
    expect(await counts()).toEqual({ ...none, approved: 1 });
    expect((await suite.call(SA, "get", "/approvals/counts")).status, "the team").toBe(404);
  });

  it("TW-43: reminds whoever has not answered, once a day, and not on the day they were asked", async () => {
    await suite.policy({ hotelProposalDecisions: 2 });
    const { projectId, proposalId } = await suite.offer("Remind");
    const kiara = await suite.approver("rem-k", projectId);
    const dev = await suite.approver("rem-d", projectId);
    const { id } = await suite.share(proposalId);
    await suite.policy({});
    expect((await suite.answer(kiara, id, YES)).body.data.status).toBe("submitted");
    expect((await remind(PM, projectId)).status, "asked today").toBe(409);

    await askedDaysAgo(id, 3);
    const sent = await remind(PM, projectId);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    expect(sent.body.data).toEqual({ reminded: 1 });
    expect(await askedAgain(dev, projectId)).toBe(1);
    expect(await askedAgain(kiara, projectId), "who answered").toBe(0);
    expect((await suite.staffReads(id)).remindedAt).not.toBeNull();
    expect((await remind(SA, projectId)).status, "twice in a day").toBe(409);
    expect(await askedAgain(dev, projectId)).toBe(1);
  });

  it("refuses, and marks nothing, when everyone who has signed in has answered", async () => {
    await suite.policy({ hotelProposalDecisions: 2 });
    const { projectId, proposalId } = await suite.offer("Left");
    const kiara = await suite.approver("left-k", projectId);
    const dev = await suite.approver("left-d", projectId);
    const { id } = await suite.share(proposalId);
    await suite.policy({});
    expect((await suite.answer(kiara, id, YES)).body.data.status).toBe("submitted");
    // Dev was given a login and has not used it yet.
    const invited = {
      where: { projectId, userId: dev.userId },
      data: { status: "invited" },
    } as const;
    await suite.prisma.projectMember.updateMany(invited);
    await askedDaysAgo(id, 3);
    const refused = await remind(PM, projectId);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("Everyone who has signed in has answered");
    expect((await suite.staffReads(id)).remindedAt).toBeNull();
  });

  it("still sends the reminder of the day itself after one sent by hand", async () => {
    const { projectId, proposalId, enquiryId } = await suite.offer("Both");
    const kiara = await suite.approver("both-k", projectId);
    const { id } = await suite.share(proposalId);
    await askedDaysAgo(id, 1);
    expect((await remind(SA, projectId)).status).toBe(200);
    await suite.app.get(ApprovalReminders).run(new Date(Date.now() + 5 * DAY_MS));
    const heard = await suite.prisma.notification.findMany({
      where: {
        recipientId: kiara.userId,
        channel: "in_app",
        entityId: { in: [proposalId, enquiryId] },
      },
      select: { templateKey: true },
    });
    expect(heard.map(({ templateKey }) => templateKey)).toContain("approval.reminder");
  });

  it("refuses a reminder with nobody to hear it, nothing waiting, or a wedding on hold", async () => {
    const { projectId, proposalId } = await suite.offer("Refuse");
    expect((await remind(SA, projectId)).body.error.message).toContain("signed in yet");
    const kiara = await suite.approver("ref-k", projectId);
    expect((await remind(SA, projectId)).body.error.message).toContain("Nothing is waiting");
    const { id } = await suite.share(proposalId);
    await askedDaysAgo(id, 1);
    const reason = { reason: "The family asked for time" };
    expect((await suite.call(SA, "post", `${WEDDINGS}/${projectId}/hold`, reason)).status).toBe(
      200,
    );
    expect((await remind(SA, projectId)).status).toBe(409);
    expect(await askedAgain(kiara, projectId)).toBe(0);
  });

  it("is for those who run approvals: not the Hotel team, another's Project Manager, or a client", async () => {
    const { projectId } = await suite.offer("Rights");
    const relative = await suite.approver("rights-k", projectId);
    const other = await suite.staff("rights-pm", "project_manager");
    const hotels = await suite.staff("rights-ht", "hotel_team");
    for (const { subject } of [hotels, other, relative]) {
      expect([403, 404], subject).toContain((await remind(subject, projectId)).status);
      expect([403, 404], subject).toContain(
        (await suite.call(subject, "get", path(projectId))).status,
      );
    }
    expect((await suite.call(PM, "get", path(projectId))).status).toBe(200);
    const nowhere = "0197a000-0000-7000-8000-00000000dead";
    expect((await suite.call(SA, "get", path(nowhere))).status).toBe(404);
  });

  it("§7: moves to its approvals, then on once the key ones are in, by its Project Manager", async () => {
    const { projectId, proposalId } = await suite.offer("Moves");
    const kiara = await suite.approver("mov-k", projectId);
    expect((await move(PM, projectId, "start-approvals")).status, "being set up").toBe(409);
    expect((await move(PM, projectId, "start-planning")).status).toBe(200);
    expect((await move(SA, projectId, "start-approvals")).status, "the matrix's PM alone").toBe(
      403,
    );
    expect((await move(PM, projectId, "start-approvals")).body.data.status).toBe("approvals");

    const { id } = await suite.share(proposalId);
    const [key] = (await standing(projectId)).keys;
    expect(key).toEqual({ recordType: "hotel_proposal", state: "waiting" });
    const early = await move(PM, projectId, "get-ready");
    expect(early.status).toBe(409);
    expect(early.body.error.message).toContain("key approval");

    expect((await suite.answer(kiara, id, YES)).status).toBe(200);
    expect((await standing(projectId)).keys[0]?.state).toBe("approved");
    expect((await move(PM, projectId, "get-ready")).body.data.status).toBe("pre_production");
    const told = await suite.prisma.notification.findMany({
      where: { entityId: projectId, channel: "in_app", templateKey: { contains: "getting_ready" } },
    });
    expect(told.every(({ recipientId }) => recipientId !== kiara.userId)).toBe(true);
  });

  it("lets a wedding move on whose family was asked nothing of the kind, or whose settings name none", async () => {
    const body = await suite.minimal("Unasked", { link: NOTHING });
    const { projectId } = (await suite.call(SA, "post", WEDDINGS, body)).body.data;
    expect((await standing(projectId)).keys[0]?.state).toBe("not_asked");
    await move(PM, projectId, "start-planning");
    await move(PM, projectId, "start-approvals");
    expect((await move(PM, projectId, "get-ready")).status).toBe(200);

    const offer = await suite.offer("NoKeys");
    await suite.approver("nokeys-k", offer.projectId);
    await suite.share(offer.proposalId);
    await move(PM, offer.projectId, "start-planning");
    await move(PM, offer.projectId, "start-approvals");
    expect((await move(PM, offer.projectId, "get-ready")).status, "waiting").toBe(409);
    await suite.policy({ keyRecordTypes: [] });
    expect((await move(PM, offer.projectId, "get-ready")).status, "none are key").toBe(200);
    await suite.policy({});
  });
});
