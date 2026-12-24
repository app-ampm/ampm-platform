import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SA, startApprovals, type ApprovalsSuite } from "./approvals-suite.js";
import { YEAR } from "./weddings-suite.js";

const YES = { decision: "approved" };

/**
 * An approval and the hotel enquiry its proposal is on (D-317): one that joins a wedding brings its proposals
 * with it, and one that closes, or is withdrawn, stops the wait.
 */
describe("Approvals as their hotel enquiry changes (e2e)", () => {
  let suite: ApprovalsSuite;

  beforeAll(async () => {
    suite = await startApprovals("E2E-ApprEnq");
  });
  afterAll(async () => suite.close());

  const proposal = (id: string) => suite.proposal(id);
  const share = (id: string, body?: object) => suite.tryShare(id, body);

  it("never leaves a proposal unasked when its enquiry joins a wedding as it is shared", async () => {
    const { accountId } = suite;
    const open = { accountId, status: { not: "closed" as const } };
    await suite.prisma.hotelEnquiry.updateMany({ where: open, data: { status: "closed" } });
    const enquiryId = await suite.enquiry(accountId, "lake-pavilion-udaipur");
    const id = await suite.draft(enquiryId);
    const [shared] = await Promise.all([share(id), suite.wedding("Meets", [enquiryId])]);
    expect([200, 409]).toContain(shared.status);
    const asked = await suite.approvalOf(id);
    expect(asked?.status).toBe(shared.status === 200 ? "submitted" : undefined);
  });

  it("asks nothing about an enquiry that is closed", async () => {
    const { projectId, enquiryId, proposalId } = await suite.offer("Shut");
    await suite.approver("shut-k", projectId);
    const closed = { status: "closed" as const };
    await suite.prisma.hotelEnquiry.update({ where: { id: enquiryId }, data: closed });
    const refused = await share(proposalId);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("enquiry is closed");
  });

  it("brings a proposal the client already has under the wedding's approvals", async () => {
    const { accountId } = suite;
    const open = { accountId, status: { not: "closed" as const } };
    await suite.prisma.hotelEnquiry.updateMany({ where: open, data: { status: "closed" } });
    const enquiryId = await suite.enquiry(accountId, "lake-pavilion-udaipur");
    const proposalId = await suite.draft(enquiryId, `${YEAR}-01-31`);
    expect((await share(proposalId)).status).toBe(200);
    expect(await suite.approvalOf(proposalId)).toBeNull();
    const projectId = await suite.wedding("Joins", [enquiryId]);
    const kiara = await suite.approver("joins-k", projectId);
    const asked = await suite.approvalOf(proposalId);
    expect(asked).toMatchObject({ status: "submitted", wedding: { id: projectId } });
    expect((await suite.answer(kiara, asked!.id, YES)).status).toBe(200);
    expect((await proposal(proposalId)).status).toBe("accepted");
  });

  it("stops the wait when it is closed, and keeps an answer already given", async () => {
    const { projectId, enquiryId, proposalId } = await suite.offer("Closes");
    const kiara = await suite.approver("closes-k", projectId);
    const { id } = await suite.share(proposalId);
    const close = { status: "closed", outcome: "declined", summary: null };
    const closed = await suite.call(
      SA,
      "patch",
      `/consultancy-admin/enquiries/${enquiryId}/status`,
      close,
    );
    expect(closed.status, JSON.stringify(closed.body)).toBe(200);
    expect((await suite.familyReads(kiara, id)).status).toBe("superseded");
    expect((await suite.answer(kiara, id, YES)).status).toBe(409);
    const audited = { entityType: "approval", entityId: id, action: "update" as const };
    expect(await suite.prisma.auditEvent.count({ where: audited })).toBe(1);
  });

  it("stops the wait when the family withdraws it", async () => {
    const { projectId, enquiryId, proposalId } = await suite.offer("Withdraws");
    const kiara = await suite.approver("withdraws-k", projectId);
    const { id } = await suite.share(proposalId);
    const path = `/consultancy/enquiries/${enquiryId}/withdraw`;
    const withdrawn = await suite.call(kiara.subject, "post", path);
    expect(withdrawn.status, JSON.stringify(withdrawn.body)).toBeLessThan(300);
    expect((await suite.staffReads(id)).status).toBe("superseded");
  });
});
