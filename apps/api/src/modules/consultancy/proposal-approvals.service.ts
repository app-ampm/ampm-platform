import { Injectable } from "@nestjs/common";
import { errors, type ProposalApproval } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests, type ApprovalTerms } from "../approvals/approval-requests.service.js";
import { ApprovalsService } from "../approvals/approvals.service.js";
import type { EnquiryRow } from "./enquiries.repository.js";
import { TERMINAL_ENQUIRY_STATUS } from "./enquiry-status.js";
import { ProposalApprovalsRepository } from "./proposal-approvals.repository.js";
import type { ProposalRow } from "./proposals.repository.js";

/** What the family is to be asked, on which wedding; null for a proposal on none, which needs no approval. */
export type ProposalAsk = (ApprovalTerms & { readonly projectId: string }) | null;

type ProposalToAsk = Pick<
  ProposalRow,
  "id" | "enquiryId" | "versionNumber" | "supersedesProposalId"
>;

const RECORD = "hotel_proposal";

/**
 * Asking a wedding's family to approve a hotel's proposal (D-317): once it is shared, or once the enquiry it
 * is on joins a wedding, and never for a proposal on no wedding, whose client answers it directly as before.
 * Each step runs inside the change that causes it, so a proposal and its approval never disagree.
 */
@Injectable()
export class ProposalApprovals {
  constructor(
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
    private readonly links: ProposalApprovalsRepository,
    private readonly approvals: ApprovalsService,
  ) {}

  /** What the family was asked about this version, as the team reads it. */
  async view({ approvalId }: Pick<ProposalRow, "approvalId">): Promise<ProposalApproval> {
    return { approval: await this.approvals.ofRecord(approvalId) };
  }

  /** Before a share: what the family would be asked. Refuses (409) one that cannot be asked now. */
  async plan(
    { projectId, status }: Pick<EnquiryRow, "projectId" | "status">,
    { validUntil }: Pick<ProposalRow, "validUntil">,
    answerBy: string | undefined,
  ): Promise<ProposalAsk> {
    if (projectId !== null) {
      if (status === TERMINAL_ENQUIRY_STATUS) throw errors.conflict("This hotel enquiry is closed");
      const days = { answerBy, lastDay: validUntil };
      return { projectId, ...(await this.requests.terms(projectId, RECORD, days)) };
    }
    if (answerBy === undefined) return null;
    throw errors.validation([
      { path: "answerBy", message: "Only a proposal on a wedding has a day to answer by" },
    ]);
  }

  /**
   * Inside the share: asks, and answers the approval's id for the proposal to keep. An enquiry that joined a
   * wedding, or closed, since `plan` read it is refused (409): what was planned is no longer what is needed.
   */
  async ask(
    ask: ProposalAsk,
    proposal: ProposalToAsk,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    const enquiry = { id: proposal.enquiryId, projectId: ask?.projectId ?? null };
    if (!(await this.links.holdEnquiry(enquiry, tx))) {
      throw errors.conflict("This hotel enquiry changed just now; reload and try again");
    }
    if (ask === null) return null;
    const { projectId, ...terms } = ask;
    const replaces = await this.links.approvalOf(proposal.supersedesProposalId, tx);
    const { id: recordId, versionNumber } = proposal;
    const request = { projectId, recordType: RECORD, recordId, versionNumber } as const;
    return this.requests.open(
      { ...request, requestedByUserId: actorId, replaces },
      terms,
      actorId,
      tx,
    );
  }

  /** After the share: the family hears that AMPM is waiting for them. */
  async asked(
    ask: NonNullable<ProposalAsk>,
    recordId: string,
    requestedByUserId: string,
  ): Promise<void> {
    const { projectId } = ask;
    await this.notices.requested({ projectId, recordType: RECORD, recordId, requestedByUserId });
  }

  /** Inside a revision, before the old version's own row moves: its approval ends with it, answered or not. */
  async replaced(
    { approvalId }: Pick<ProposalRow, "approvalId">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (approvalId !== null) await this.requests.end([approvalId], "replaced", actorId, tx);
  }

  /** Inside an enquiry's closing: nobody waits for an answer to it any more. */
  async enquiryClosed(
    enquiryId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.requests.end(await this.links.sharedApprovals(enquiryId, tx), "closed", actorId, tx);
  }

  /**
   * Inside enquiries joining a wedding: a proposal their client already has now needs the family's approval.
   * They heard of it when it was shared, so nobody is told again, and it is asked for in the name of whoever
   * wrote the proposal.
   */
  async enquiriesJoined(
    enquiryIds: readonly string[],
    projectId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const proposals = await this.links.holdUnasked(enquiryIds, actorId, tx);
    for (const { id: recordId, versionNumber, validUntil, createdBy } of proposals) {
      const ask = {
        projectId,
        recordType: RECORD,
        recordId,
        versionNumber,
        requestedByUserId: createdBy ?? actorId,
        replaces: null,
      } as const;
      const terms = await this.requests.usualTerms(RECORD, validUntil);
      await this.links.askedBy(recordId, await this.requests.open(ask, terms, actorId, tx), tx);
    }
  }
}
