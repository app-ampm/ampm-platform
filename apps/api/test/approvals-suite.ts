import type { ClientApproval, HotelProposalInternalView, StaffApproval } from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { startWeddings, WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

const APPROVALS = "/approvals-admin/approvals";
const PROPOSALS = "/consultancy-admin/proposals";
const POLICY = "/admin/configurations/approvals.policy";
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };

/** The seeded Super Admin, who asks unless a test says otherwise. */
export const SA = "local:admin";
export const PM = "local:pm";

const inr = (minor: number) => ({ minor, currency: "INR" });

/** A wedding, a hotel enquiry on it, and a draft proposal ready to share. */
export interface Offer {
  readonly projectId: string;
  readonly enquiryId: string;
  readonly proposalId: string;
}

/** The wedding suite, with what the approval suites do to it. */
export interface ApprovalsSuite extends WeddingsSuite {
  /** A new login of the family who may approve for these weddings. */
  approver(name: string, ...projectIds: readonly string[]): Promise<Login>;
  wedding(name: string, enquiryIds?: readonly string[]): Promise<string>;
  /** A draft proposal on an enquiry, good until `validUntil` when given. */
  draft(enquiryId: string, validUntil?: string): Promise<string>;
  /** A wedding with a draft proposal on it; each closes the enquiry the last one left on that hotel. */
  offer(name: string, validUntil?: string): Promise<Offer>;
  /** A proposal as the team reads it. */
  proposal(id: string): Promise<HotelProposalInternalView>;
  tryShare(proposalId: string, body?: object): Promise<request.Response>;
  /** Shares a proposal and answers its approval, which must be waiting. */
  share(proposalId: string, body?: object): Promise<StaffApproval>;
  /** What the team reads of a proposal's approval; null when it needs none. */
  approvalOf(proposalId: string): Promise<StaffApproval | null>;
  staffReads(id: string): Promise<StaffApproval>;
  familyReads(who: Login, id: string): Promise<ClientApproval>;
  answer(who: Login | string, id: string, body: object): Promise<request.Response>;
  onBehalf(subject: string, id: string, body: object): Promise<request.Response>;
  /** Changes the approval settings; the baseline comes back when the suite closes. */
  policy(value: object): Promise<void>;
}

/**
 * Starts the API with the wedding workspace on, for approvals (D-317).
 *
 * @example
 * let suite: ApprovalsSuite;
 * beforeAll(async () => (suite = await startApprovals("E2E-Approve")));
 */
export async function startApprovals(tag: string): Promise<ApprovalsSuite> {
  const suite = await startWeddings(tag);
  const { call, prisma } = suite;

  const ok = async (sent: Promise<request.Response>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const wedding: ApprovalsSuite["wedding"] = async (name, enquiryIds = []) => {
    const body = await suite.minimal(name, { link: { ...NOTHING, enquiryIds } });
    return (await ok(call(SA, "post", WEDDINGS, body))).projectId;
  };
  const draft: ApprovalsSuite["draft"] = async (enquiryId, validUntil) => {
    const body = {
      enquiryId,
      validUntil: validUntil ?? null,
      clientTotal: inr(5_000_000),
      internalTotal: inr(4_200_000),
      lines: [],
    };
    return (await ok(call(SA, "post", PROPOSALS, body))).id;
  };
  const approvalOf: ApprovalsSuite["approvalOf"] = async (proposalId) =>
    (await ok(call(SA, "get", `${PROPOSALS}/${proposalId}/approval`))).approval;
  const tryShare: ApprovalsSuite["tryShare"] = (proposalId, body) =>
    call(SA, "post", `${PROPOSALS}/${proposalId}/share`, body);
  const policy = async (value: object) => {
    const usual = { answerWithinDays: 7, remindDaysBefore: 2, hotelProposalDecisions: 1 };
    await ok(call(SA, "put", POLICY, { value: { ...usual, ...value } }));
  };

  return {
    ...suite,
    approver: async (name, ...projectIds) => {
      const login = await suite.family(name, ...projectIds);
      const { userId } = login;
      await prisma.projectMember.updateMany({ where: { userId }, data: { canApprove: true } });
      return login;
    },
    wedding,
    draft,
    offer: async (name, validUntil) => {
      const { accountId } = suite;
      const open = { accountId, status: { not: "closed" as const } };
      await prisma.hotelEnquiry.updateMany({ where: open, data: { status: "closed" } });
      const enquiryId = await suite.enquiry(
        accountId,
        "lake-pavilion-udaipur",
        "proposal_received",
      );
      const projectId = await wedding(name, [enquiryId]);
      return { projectId, enquiryId, proposalId: await draft(enquiryId, validUntil) };
    },
    approvalOf,
    proposal: (id) => ok(call(SA, "get", `${PROPOSALS}/${id}`)),
    tryShare,
    share: async (proposalId, body) => {
      await ok(tryShare(proposalId, body));
      const approval = await approvalOf(proposalId);
      if (!approval) throw new Error("the proposal was shared with no approval");
      return approval;
    },
    staffReads: (id) => ok(call(SA, "get", `${APPROVALS}/${id}`)),
    familyReads: ({ subject }, id) => ok(call(subject, "get", `/approvals/${id}`)),
    answer: (who, id, body) => {
      const subject = typeof who === "string" ? who : who.subject;
      return call(subject, "post", `/approvals/${id}/decision`, body);
    },
    onBehalf: (subject, id, body) => call(subject, "post", `${APPROVALS}/${id}/decision`, body),
    policy,
    close: async () => {
      await policy({});
      await suite.close();
    },
  };
}
