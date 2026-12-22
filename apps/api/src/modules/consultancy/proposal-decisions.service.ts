import { Injectable } from "@nestjs/common";
import { errors, type HotelProposalDecision, type HotelProposalDecisionRequest } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { EventBus } from "../../jobs/event-bus.js";
import { AuditService } from "../../policy/audit.service.js";
import { hasOfferEnded } from "./day-checks.js";
import { ProposalHistory } from "./proposal-history.js";
import { isProposalTransitionAllowed } from "./proposal-status.js";
import { proposalAccepted, proposalDeclined } from "./proposals.events.js";
import { assertProposalChanged, emitProposalEvent } from "./proposals.helpers.js";
import { type ProposalRow, ProposalsRepository } from "./proposals.repository.js";

/** Whose answer it is, and who wrote it down: the same person, unless AMPM did it for them. */
export interface Answerer {
  readonly decidedBy: string;
  readonly writtenBy: string;
}

/** The answers that move a proposal on for good, and the event each is. */
const EVENTS = { accepted: proposalAccepted, declined: proposalDeclined } as const;

/**
 * The client's answer to a shared proposal (AC-05.2): accept, decline, or ask for changes. A yes or a no is
 * refused once `valid_until` has passed; asking for changes is not. ProposalHistory writes the answer down,
 * with what the client asks to have changed. A client on no wedding answers directly (`decide`); a wedding's
 * family through its approval, which settles the proposal in the approval's own transaction (`write`, D-317).
 */
@Injectable()
export class ProposalDecisions {
  constructor(
    private readonly proposals: ProposalsRepository,
    private readonly history: ProposalHistory,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly bus: EventBus,
    private readonly logger: AppLogger,
  ) {}

  /** Refuses (409) an answer the proposal cannot take now. */
  assertDecidable(
    { status, validUntil }: Pick<ProposalRow, "status" | "validUntil">,
    decision: HotelProposalDecision,
  ): void {
    if (status !== "shared") throw errors.conflict(`A ${status} proposal cannot be decided`);
    if (!isProposalTransitionAllowed(status, decision)) {
      throw errors.conflict(`A proposal cannot move from ${status} to ${decision}`);
    }
    if (decision !== "revision_requested" && hasOfferEnded(validUntil)) {
      throw errors.conflict("This proposal has expired; ask AMPM for a revised version");
    }
  }

  async decide(
    current: ProposalRow,
    deciderUserId: string,
    accountId: string,
    answer: HotelProposalDecisionRequest,
  ): Promise<void> {
    this.assertDecidable(current, answer.decision);
    const answerer = { decidedBy: deciderUserId, writtenBy: deciderUserId };
    await this.prisma.$transaction((tx) => this.write(current, answer, answerer, tx));
    await this.announce(current, accountId, answer.decision);
  }

  /** The answer as it is kept: the proposal's status, its audit and its history, in the caller's transaction. */
  async write(
    current: ProposalRow,
    answer: HotelProposalDecisionRequest,
    { decidedBy, writtenBy }: Answerer,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { decision } = answer;
    const patch =
      decision === "revision_requested"
        ? { status: decision }
        : { status: decision, decidedAt: new Date(), decidedByUserId: decidedBy };
    assertProposalChanged(await this.proposals.updateStatus(current, patch, writtenBy, tx));
    await this.audit.record(
      {
        action: "update",
        entityType: "hotel_proposal",
        entityId: current.id,
        before: { status: "shared" },
        after: { status: decision },
        maskImages: false,
      },
      tx,
    );
    await this.history.answered(current, answer, writtenBy, tx);
  }

  /** Once the answer is saved: the domain event of a yes or a no; asking for changes has none. */
  async announce(
    current: ProposalRow,
    accountId: string,
    decision: HotelProposalDecision,
  ): Promise<void> {
    if (decision === "revision_requested") return;
    await emitProposalEvent(this.bus, this.logger, EVENTS[decision], current, accountId);
  }
}
