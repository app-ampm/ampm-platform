import { Injectable } from "@nestjs/common";
import { errors, type VendorAssignmentStatus, type VendorDecision } from "@ampm/core";
import { canDecideVendor, vendorDecisionsFrom } from "@ampm/policy";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { assertWeddingOpen } from "../../approvals/approval-requests.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorOptionEndings } from "./vendor-option-endings.js";
import { VendorOptionNotices } from "./vendor-option-notices.js";
import type { OptionAt } from "./vendor-options-reads.service.js";
import {
  VendorOptionsRepository,
  type VendorAnswer,
  type VendorOptionRow,
} from "./vendor-options.repository.js";

/** Why one that stands here takes no such answer. */
const STANDS: Readonly<Record<VendorAssignmentStatus, string>> = {
  option: "This vendor is waiting for an answer",
  shortlisted: "This vendor is on the shortlist already. Choose them, or say no",
  selected: "This vendor is chosen already",
  contracted: "This vendor is booked already",
  delivering: "This vendor is working on the wedding already",
  completed: "This vendor’s work is done",
  cancelled: "This vendor isn’t offered any more",
  declined: "This vendor was turned down already",
};

/** "Interested" says they like it, and leaves it an option. */
const statusAfter = (decision: VendorDecision): VendorAssignmentStatus =>
  decision === "interested" ? "option" : decision;

/**
 * Keeps what a wedding's family says of a vendor it was shown, from one of them or written down by AMPM (AC-08.4,
 * D-330). A yes can be the first thing they say, and a no can come after shortlisting. In one transaction, with the
 * option held, so of two answers given at once the second is told what the first one was.
 */
@Injectable()
export class VendorAnswers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly notices: VendorOptionNotices,
    private readonly endings: VendorOptionEndings,
    private readonly audit: AuditService,
  ) {}

  /** Who may answer for the family, and what shows it, was settled by the caller. */
  give(principal: Principal, at: OptionAt, answer: VendorAnswer): Promise<void> {
    return this.giveAll(principal, { projectId: at.projectId, optionIds: [at.optionId] }, answer);
  }

  /** The same answer to several vendors, which are all of them settled by it or none is; the team hears once. */
  async giveAll(
    principal: Principal,
    { projectId, optionIds }: { readonly projectId: string; readonly optionIds: readonly string[] },
    answer: VendorAnswer,
  ): Promise<void> {
    const rows = await this.prisma.$transaction(async (tx) => {
      assertWeddingOpen(await this.records.hold(projectId, tx));
      await this.options.lock(optionIds, tx);
      const stored = await this.options.named(projectId, optionIds, tx);
      if (stored.length < optionIds.length) throw errors.notFound();
      for (const row of stored) assertTakes(principal, row, answer.decision);
      for (const row of stored) await this.settle(row, answer, tx);
      return stored;
    });
    await this.notices.answered(rows, answer.recordedBy);
  }

  private async settle(
    row: VendorOptionRow,
    answer: VendorAnswer,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const status = statusAfter(answer.decision);
    await this.options.answer(row.id, answer, status, tx);
    if (status === "declined") {
      await this.endings.ended(row.id, answer.recordedBy ?? answer.decidedBy, tx);
    }
    await this.record(row, answer, status, tx);
  }

  /** The audit names whose answer it was and who wrote it down; the words stay with the answer. */
  private async record(
    { id, projectId, status: from, clientDecision }: VendorOptionRow,
    { comment, ...answer }: VendorAnswer,
    status: VendorAssignmentStatus,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      {
        action: answer.decision === "selected" ? "approve" : "update",
        entityType: "vendor_assignment",
        entityId: id,
        projectId,
        before: { status: from, decision: clientDecision },
        after: { status, ...answer, hasComment: comment !== null },
        maskImages: false,
      },
      tx,
    );
  }
}

function assertTakes(principal: Principal, row: VendorOptionRow, decision: VendorDecision): void {
  const { projectId, status, presentedAt } = row;
  if (presentedAt === null) {
    throw errors.conflict("The family hasn’t been shown this vendor yet. Send it first");
  }
  if (!vendorDecisionsFrom(status).includes(decision)) throw errors.conflict(STANDS[status]);
  if (!canDecideVendor(toPolicyPrincipal(principal), { projectId, status }, decision)) {
    throw errors.forbidden();
  }
}
