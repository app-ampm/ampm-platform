import { Injectable } from "@nestjs/common";
import type { HotelProposalDecision } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { EnquiryRow } from "./enquiries.repository.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { movesOnShare, proposalSentSummary } from "./enquiry-share-advance.js";
import type { ProposalRow } from "./proposals.repository.js";

const ANSWER: Record<HotelProposalDecision, (versionNumber: number) => string> = {
  accepted: (version) => `Proposal version ${version} accepted`,
  declined: (version) => `Proposal version ${version} declined`,
  revision_requested: (version) => `Changes asked for on proposal version ${version}`,
};

/**
 * What a proposal adds to its enquiry's timeline, which the client reads too (D-273): each version sent
 * and each answer given. The first version's share moves the enquiry, and that move is its entry
 * (EnquiryShareAdvance); a later one moves nothing, so it gets an entry of its own here. Written in the
 * proposal's own transaction: the change and its entry, or neither.
 */
@Injectable()
export class ProposalHistory {
  constructor(private readonly events: EnquiryEventsRepository) {}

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
    proposal: Pick<ProposalRow, "enquiryId" | "versionNumber">,
    decision: HotelProposalDecision,
    deciderUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const summary = ANSWER[decision](proposal.versionNumber);
    await this.append(proposal.enquiryId, "proposal", summary, deciderUserId, tx);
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
