import { indiaDate, indiaDay } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { PM, SA, startApprovals, type ApprovalsSuite, type Offer } from "./approvals-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const APPROVALS = "/approvals-admin/approvals";
const YES = { decision: "approved" };
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

/**
 * Who reads an approval, who answers one, and an answer AMPM writes down for the family (AC-06.6, AC-09.4,
 * permission-matrix §5.9 and §6). Anything a person may not see is the 404 of something that is not there.
 */
describe("Who sees and answers an approval (e2e)", () => {
  let suite: ApprovalsSuite;
  let offer: Offer;
  let id: string;
  let kiara: Login;
  let reader: Login;

  beforeAll(async () => {
    suite = await startApprovals("E2E-ApprAcc");
    offer = await suite.offer("Access");
    kiara = await suite.approver("k", offer.projectId);
    reader = await suite.family("reader", offer.projectId);
    ({ id } = await suite.share(offer.proposalId));
  });
  afterAll(async () => suite.close());

  const read = (subject: string, path = `${APPROVALS}/${id}`) => suite.call(subject, "get", path);
  const ids = (res: request.Response): string[] =>
    res.body.data.items.map((item: { id: string }) => item.id);

  describe("the family", () => {
    it("AC-09.4: reads it with everyone on the wedding, and answers only where they may approve", async () => {
      const theirs = await suite.familyReads(reader, id);
      expect(theirs).toMatchObject({ id, title: "The Lake Pavilion", canDecide: false });
      expect((await suite.answer(reader, id, YES)).status).toBe(403);
      const elsewhere = await suite.approver("elsewhere", await suite.wedding("Elsewhere"));
      expect((await suite.answer(elsewhere, id, YES)).status).toBe(404);
      expect((await read(elsewhere.subject, `/approvals/${id}`)).status).toBe(404);
      expect(ids(await read(elsewhere.subject, "/approvals"))).toEqual([]);
      expect((await suite.staffReads(id)).status).toBe("submitted");
    });

    it("lists what waits for it, and what has been settled", async () => {
      expect(ids(await read(kiara.subject, "/approvals?state=waiting"))).toEqual([id]);
      expect(ids(await read(kiara.subject, "/approvals?state=settled"))).toEqual([]);
      const ofIt = `/approvals?recordType=hotel_proposal&recordId=${offer.proposalId}`;
      expect(ids(await read(kiara.subject, ofIt))).toEqual([id]);
      expect((await read(kiara.subject, "/approvals?who=me")).status).toBe(400);
    });

    it("is the only side of the portal's routes: staff, a demo and a stranger find nothing", async () => {
      for (const who of [SA, PM, "local:prospect"]) {
        expect((await read(who, `/approvals/${id}`)).status, who).toBe(404);
        expect((await suite.answer(who, id, YES)).status, who).toBe(404);
      }
      const { status } = await request(suite.app.getHttpServer()).get(`/approvals/${id}`);
      expect(status).toBe(401);
    });
  });

  describe("the team", () => {
    it("reads them as the matrix says: a Project Manager their own weddings', others none", async () => {
      expect((await read(PM)).status).toBe(200); // The seeded lead runs this wedding.
      expect(ids(await read(PM, `${APPROVALS}?projectId=${offer.projectId}`))).toEqual([id]);
      const other = await suite.staff("pm2", "project_manager", await suite.wedding("Theirs"));
      expect((await read(other.subject)).status).toBe(404);
      expect(ids(await read(other.subject, APPROVALS))).toEqual([]);
      const day = { answerBy: indiaDay(indiaDate(new Date(), 3)) };
      const moved = await suite.call(other.subject, "patch", `${APPROVALS}/${id}`, day);
      expect(moved.status).toBe(404);
      for (const who of ["local:sm", "local:ht", "local:fa", "local:cd", kiara.subject]) {
        expect((await read(who)).status, who).toBe(404);
        const said = { ...YES, approverUserId: kiara.userId, comment: "She called" };
        expect((await suite.onBehalf(who, id, said)).status, who).toBe(404);
      }
    });

    it("shows whoever reads the proposal its approval, the Hotel team too", async () => {
      const path = `/consultancy-admin/proposals/${offer.proposalId}/approval`;
      const seen = await read("local:ht", path);
      expect(seen.body.data.approval).toMatchObject({ id, status: "submitted" });
      expect((await read(kiara.subject, path)).status).toBe(404);
    });

    it("moves the day to answer by, forgets the reminder, and keeps what it was", async () => {
      await suite.prisma.approval.update({ where: { id }, data: { remindedAt: new Date() } });
      const answerBy = indiaDay(indiaDate(new Date(), 12));
      const moved = await suite.call(PM, "patch", `${APPROVALS}/${id}`, { answerBy });
      expect(moved.body.data).toMatchObject({ answerBy, remindedAt: null });
      const past = { answerBy: "2020-01-01" };
      expect((await suite.call(PM, "patch", `${APPROVALS}/${id}`, past)).status).toBe(400);
      const proposal = { where: { id: offer.proposalId } };
      const validUntil = indiaDate(new Date(), 10);
      await suite.prisma.hotelProposal.update({ ...proposal, data: { validUntil } });
      const late = await suite.call(PM, "patch", `${APPROVALS}/${id}`, { answerBy });
      expect(late.status, "after the offer ends").toBe(400);
      expect(late.body.error.details[0].message).toContain("offer ends before that day");
      await suite.prisma.hotelProposal.update({ ...proposal, data: { validUntil: null } });
      const audited = await suite.prisma.auditEvent.findFirstOrThrow({
        where: { entityType: "approval", entityId: id, action: "update" },
      });
      expect(audited.afterJson).toMatchObject({ answerBy });
      expect(audited.beforeJson).toHaveProperty("answerBy");
    });
  });

  describe("an answer AMPM writes down (AC-06.6)", () => {
    /** Uploads a file to an approval as the seeded Project Manager. */
    const attach = async (approvalId: string) => {
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      return request(suite.app.getHttpServer())
        .post(`${APPROVALS}/${approvalId}/evidence`)
        .set("authorization", `Bearer ${await adapter.mint(PM)}`)
        .set("content-type", "application/octet-stream")
        .send(PDF);
    };

    it("needs whose it is, and a note of how it came or the message itself", async () => {
      const bare = { ...YES, approverUserId: kiara.userId };
      const refused = await suite.onBehalf(PM, id, bare);
      expect(refused.status).toBe(400);
      expect(refused.body.error.details[0].path).toBe("comment");
      const notTheirs = { ...bare, approverUserId: reader.userId, comment: "He called" };
      const wrong = await suite.onBehalf(PM, id, notTheirs);
      expect(wrong.status).toBe(400);
      expect(wrong.body.error.details[0].path).toBe("approverUserId");
    });

    it("keeps both names, tells the family AMPM wrote it down, and never says who or shows the file", async () => {
      const kept = await attach(id);
      expect(kept.status, JSON.stringify(kept.body)).toBe(201);
      const { documentId } = kept.body.data as { documentId: string };
      const said = { ...YES, approverUserId: kiara.userId, evidenceDocumentId: documentId };
      const res = await suite.onBehalf(PM, id, said);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const pm = await suite.userId(PM);
      expect(res.body.data).toMatchObject({
        status: "approved",
        answers: [
          {
            approver: { id: kiara.userId },
            recordedByAmpm: true,
            recordedBy: { id: pm },
            evidenceDocumentId: documentId,
          },
        ],
      });
      const [theirs] = (await suite.familyReads(reader, id)).answers;
      expect(theirs).toMatchObject({ recordedByAmpm: true, approver: { id: kiara.userId } });
      expect(theirs).not.toHaveProperty("recordedBy");
      expect(theirs).not.toHaveProperty("evidenceDocumentId");
      const audited = await suite.prisma.auditEvent.findFirstOrThrow({
        where: { entityType: "approval", entityId: id, action: "approve" },
      });
      expect(audited.actorUserId).toBe(pm);
      expect(audited.afterJson).toMatchObject({
        approverUserId: kiara.userId,
        recordedOnBehalfBy: pm,
        evidenceDocumentId: documentId,
      });
      const proposal = { where: { id: offer.proposalId } };
      expect(await suite.prisma.hotelProposal.findUniqueOrThrow(proposal)).toMatchObject({
        status: "accepted",
        decidedByUserId: kiara.userId,
      });

      const link = (who: string) =>
        suite.call(who, "post", `${APPROVALS}/${id}/evidence/${documentId}/link`);
      expect((await link(PM)).status).toBe(201);
      for (const who of ["local:ht", kiara.subject]) expect((await link(who)).status).toBe(404);
    });

    it("takes a file only from the approval it proves, and nothing once it is answered", async () => {
      const next = await suite.offer("Next");
      const asha = await suite.approver("next-a", next.projectId);
      const asked = await suite.share(next.proposalId);
      const other = await suite.prisma.document.findFirstOrThrow({
        where: { ownerType: "approval", ownerId: id },
      });
      const said = { ...YES, approverUserId: asha.userId, evidenceDocumentId: other.id };
      const refused = await suite.onBehalf(SA, asked.id, said);
      expect(refused.status).toBe(400);
      expect(refused.body.error.details[0].path).toBe("evidenceDocumentId");
      const note = { ...YES, approverUserId: asha.userId, comment: "She called at noon" };
      expect((await suite.onBehalf(SA, asked.id, note)).status).toBe(200);
      expect((await suite.onBehalf(SA, asked.id, note)).status).toBe(409);
      expect((await attach(asked.id)).status).toBe(409);
    });

    it("waits with the family's own answers while the wedding is on hold", async () => {
      const held = await suite.offer("OnHold");
      const asha = await suite.approver("hold-a", held.projectId);
      const asked = await suite.share(held.proposalId);
      const reason = { reason: "The family asked for time" };
      const hold = await suite.call(SA, "post", `${WEDDINGS}/${held.projectId}/hold`, reason);
      expect(hold.status).toBe(200);
      const note = { ...YES, approverUserId: asha.userId, comment: "She called at noon" };
      expect((await suite.onBehalf(SA, asked.id, note)).status).toBe(409);
    });
  });

  it("is not there at all while the wedding workspace is off, as in production", async () => {
    await suite.switchTo(false);
    try {
      for (const [who, path] of [
        [SA, APPROVALS],
        [SA, `${APPROVALS}/${id}`],
        [kiara.subject, "/approvals"],
        [kiara.subject, `/approvals/${id}`],
      ] as const) {
        expect((await read(who, path)).status, path).toBe(404);
      }
    } finally {
      await suite.switchTo(true);
    }
  });
});
