import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors, type ApprovalDecision } from "@ampm/core";

import { toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalRecord,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { BudgetVendorPrices } from "../budget/budget-vendor-prices.service.js";
import { hasOfferEnded } from "../consultancy/day-checks.js";
import { MediaService } from "../media/media.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  VendorOptionEndings,
  type EndsWithOption,
} from "../vendors/options/vendor-option-endings.js";
import { VendorOptionNotices } from "../vendors/options/vendor-option-notices.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import { VendorProposalSharing } from "./vendor-proposal-sharing.service.js";
import { VendorProposalYes } from "./vendor-proposal-yes.service.js";
import {
  VendorProposalsRepository,
  type VendorProposalRow,
} from "./vendor-proposals.repository.js";

type Tx = Prisma.TransactionClient;

/** What each answer but a yes makes of a version. */
const AFTER = { rejected: "declined", revision_requested: "revision_requested" } as const;

interface Work {
  readonly vendor: { readonly name: string };
  readonly weddingFunction: { readonly name: string } | null;
}

/**
 * "Lumen and Lace: The wedding in photographs". The same vendor may be asked about for two functions, so it says which
 * one, unless the title does already: "Marigold Lane: Décor, Reception".
 */
function calledFor(title: string, { vendor, weddingFunction: at }: Work): string {
  const isNamed = at === null || title.toLowerCase().includes(at.name.toLowerCase());
  return `${vendor.name}: ${title}${isNamed ? "" : `, ${at.name}`}`;
}

/**
 * A vendor's proposal as something a wedding's family approves (AC-09.2, D-332): what it is called, when it can take
 * no answer, and what the answer does to it. It ends with its vendor: one taken off the wedding, or turned down,
 * leaves nothing to answer.
 */
@Injectable()
export class VendorProposalApprovalSubject
  implements ApprovalSubject, EndsWithOption, OnModuleInit
{
  readonly recordType = "vendor_proposal";

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly endings: VendorOptionEndings,
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly proposals: VendorProposalsRepository,
    private readonly sharing: VendorProposalSharing,
    private readonly yes: VendorProposalYes,
    private readonly prices: BudgetVendorPrices,
    private readonly notices: VendorOptionNotices,
    private readonly media: MediaService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
    this.endings.register(this);
  }

  async describe(recordIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const rows = await this.proposals.named(recordIds);
    const vendorIds = rows.map(({ assignment }) => assignment.vendor.id);
    const covers = await this.media.clientCovers("vendor", vendorIds, "client");
    return new Map(
      rows.map(({ id, vendorAssignmentId, title, clientAmount, assignment }) => [
        id,
        {
          title: calledFor(title, assignment),
          hotel: null,
          pictureUrl: covers.get(assignment.vendor.id) ?? null,
          amount: toClientMoney(clientAmount),
          opens: { entityType: "vendor_assignment", entityId: vendorAssignmentId },
        },
      ]),
    );
  }

  async lastDay(recordId: string): Promise<Date | null> {
    return (await this.require(recordId)).validUntil;
  }

  async assertAnswerable(recordId: string, decision: ApprovalDecision): Promise<void> {
    const { status, validUntil } = await this.require(recordId);
    if (status !== "shared") throw errors.conflict("AMPM is no longer asking about this price");
    if (decision !== "revision_requested" && hasOfferEnded(validUntil)) {
      throw errors.conflict("This offer has ended. Ask AMPM for a new version of it");
    }
  }

  /** The wedding and then the vendor, as every change of either is made, so the answers of a wedding take turns. */
  async prepare(recordId: string, tx: Tx): Promise<void> {
    const { projectId, vendorAssignmentId } = await this.require(recordId, tx);
    await this.records.hold(projectId, tx);
    await this.options.lock([vendorAssignmentId], tx);
  }

  async settle(outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const { recordId, decision, approverUserId, recordedBy } = outcome;
    const row = await this.require(recordId, tx);
    if (decision === "approved") return this.yes.settle(row, outcome, tx);
    const answered = { decidedAt: new Date(), decidedBy: approverUserId };
    const held = { projectId: row.projectId, tx };
    const to = { status: AFTER[decision], ...answered };
    await this.sharing.move(held, row, to, recordedBy ?? approverUserId);
  }

  async announce({ recordId, decision, ...outcome }: ApprovalOutcome): Promise<void> {
    const row = await this.proposals.find({ id: recordId });
    const option = row && (await this.options.find(row.projectId, row.vendorAssignmentId));
    if (!option) return;
    await this.notices.answered([option], outcome.recordedBy, outcome.requestedByUserId);
    if (decision === "approved") await this.prices.announce(option.projectId);
  }

  async optionEnded(optionId: string, actorId: string, tx: Tx): Promise<void> {
    const waiting = await this.proposals.list(
      { vendorAssignmentId: optionId, status: "shared" },
      tx,
    );
    for (const row of waiting) {
      await this.sharing.close({ projectId: row.projectId, tx }, row, "withdrawn", actorId);
    }
  }

  private async require(id: string, tx?: Tx): Promise<VendorProposalRow> {
    const row = await this.proposals.find({ id }, tx);
    if (!row) throw errors.notFound();
    return row;
  }
}
