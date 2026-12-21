import { Injectable } from "@nestjs/common";
import type { HotelProposalDecision, HotelProposalDecisionRequest } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import type { EnquiryRow } from "./enquiries.repository.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { movesOnShare, proposalSentSummary } from "./enquiry-share-advance.js";
import { proposalComment } from "./proposals.helpers.js";
import type { ProposalRow } from "./proposals.repository.js";

const ANSWER: Record<HotelProposalDecision, (versionNumber: number) => string> = {
  accepted: (version) => `Proposal version ${version} accepted`,
  declined: (version) => `Proposal version ${version} declined`,
  revision_requested: (version) => `Changes asked for on proposal version ${version}`,
};

/**
 * What a proposal adds to its enquiry's timeline, which the client reads too (D-273): each version sent
 * and each answer given. The first version's share moves the enquiry, and that move is its entry
 * (EnquiryShareAdvance); a later one moves nothing, so it gets an entry of its own here. What the
 * client asks to have changed joins the proposal's comments with their answer. Written in the proposal's
 * own transaction: the change and what it leaves here, or neither.
 */
@Injectable()
export class ProposalHistory {
  constructor(
    private readonly events: EnquiryEventsRepository,
    private readonly comments: CommentsRepository,
  ) {}

  async sent(
    proposal: Pick<ProposalRow, "versionNumber">,
    enquiry: Pick<EnquiryRow, "id" | "status">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (movesOnShare(enquiry.status)) return;
    const summary = proposalSentSummary(proposal.versionNumber);
    await this.append(enquiry.id, "client_update", summary, actorId, tx);
  }

  async answered(
    proposal: Pick<ProposalRow, "id" | "enquiryId" | "versionNumber">,
    { decision, note }: HotelProposalDecisionRequest,
    deciderUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const summary = ANSWER[decision](proposal.versionNumber);
    await this.append(proposal.enquiryId, "proposal", summary, deciderUserId, tx);
    if (note !== undefined)
      await this.comments.create(proposalComment(proposal.id, deciderUserId, note), tx);
  }

  private async append(
    enquiryId: string,
    eventType: "client_update" | "proposal",
    summary: string,
    userId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.events.create(
      {
        enquiryId,
        eventType,
        occurredAt: new Date(),
        userId,
        summary,
        internalOnly: false,
        documentId: null,
      },
      userId,
      tx,
    );
  }
}
