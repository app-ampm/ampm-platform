import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorProposalCreateRequest,
  type VendorProposalItem,
  type VendorProposalList,
  type VendorProposalPlaces,
  type VendorProposalUpdateRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { BudgetVendorPrices } from "../budget/budget-vendor-prices.service.js";
import { assertValidUntilAhead } from "../consultancy/day-checks.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  assertOnWedding,
  OptionWrites,
  type HeldOption,
} from "../vendors/options/option-writes.service.js";
import { VendorQuotesRepository } from "./quotes/vendor-quotes.repository.js";
import { reachesCosts } from "./vendor-proposal-keys.js";
import {
  VendorProposalsRepository,
  type VendorProposalRow,
} from "./vendor-proposals.repository.js";
import {
  asSent,
  proposalImage,
  toProposal,
  toProposalData,
  toProposalWithCost,
} from "./vendor-proposals.view.js";

/** One version on one wedding. */
export interface ProposalAt {
  readonly projectId: string;
  readonly proposalId: string;
}

const FIXED =
  "The family was shown this version, so it stays as it is. Start a new version to change it.";

/** Refuses a change to anything but a draft (AC-09.2). */
export function assertDraft({ status }: Pick<VendorProposalRow, "status">): void {
  if (status !== "draft") throw errors.conflict(FIXED);
}

/** Refuses the cost, and the quote behind it, from someone who may read them and never set them (§5.8). */
function assertSetsCosts(
  principal: Principal,
  projectId: string,
  { cost, quoteId }: Pick<VendorProposalUpdateRequest, "cost" | "quoteId">,
): void {
  if (cost === undefined && quoteId === undefined) return;
  if (!reachesCosts(principal, "update", projectId)) throw errors.forbidden();
}

/**
 * What AMPM offers a wedding's family for each vendor's work (TW-39, D-332), as the team writes it: a draft that is
 * its own until it is shared, one for a vendor's work at a time, and a new version for every change after that.
 * Sharing one and taking it back are `VendorProposalSharing`.
 */
@Injectable()
export class VendorProposals {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: OptionWrites,
    private readonly proposals: VendorProposalsRepository,
    private readonly quotes: VendorQuotesRepository,
    private readonly prices: BudgetVendorPrices,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<VendorProposalList> {
    await this.records.require(principal, access, projectId);
    const rows = await this.proposals.list({ projectId });
    return { items: rows.map((row) => view(principal, row)) };
  }

  /** Where in the budget a price can go. */
  async places(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<VendorProposalPlaces> {
    await this.records.require(principal, access, projectId);
    return this.prices.places(projectId);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    { optionId, cost, quoteId, ...said }: VendorProposalCreateRequest,
  ): Promise<VendorProposalItem> {
    assertSetsCosts(principal, projectId, { cost, quoteId });
    assertValidUntilAhead(said.validUntil);
    const fields = { ...said, cost: cost ?? null, quoteId: quoteId ?? null };
    const id = await this.writes.on(principal, access, { projectId, optionId }, async (held) => {
      assertOnWedding(held.option);
      await this.assertNoDraft(held);
      await this.assertQuote(held, fields.quoteId);
      const at = { projectId, vendorAssignmentId: optionId };
      const data = toProposalData(fields);
      const row = await this.proposals.create(at, data, staffId(principal), held.tx);
      const after = { ...at, ...proposalImage(fields), versionNumber: row.versionNumber };
      await this.record(held, { action: "create", entityId: row.id, after });
      return row.id;
    });
    return this.one(principal, { projectId, proposalId: id });
  }

  async update(
    principal: Principal,
    access: Access,
    at: ProposalAt,
    request: VendorProposalUpdateRequest,
  ): Promise<VendorProposalItem> {
    assertSetsCosts(principal, at.projectId, request);
    assertValidUntilAhead(request.validUntil);
    await this.on(principal, access, at, async (held, row) => {
      assertDraft(row);
      if (request.quoteId !== undefined) await this.assertQuote(held, request.quoteId);
      const before = asSent(row);
      const after = { ...before, ...request };
      await this.proposals.update(row.id, toProposalData(after), staffId(principal), held.tx);
      const images = { before: proposalImage(before), after: proposalImage(after) };
      await this.record(held, { action: "update", entityId: row.id, ...images });
    });
    return this.one(principal, at);
  }

  async one(principal: Principal, at: ProposalAt): Promise<VendorProposalItem> {
    return view(principal, await this.require(at));
  }

  async require({ projectId, proposalId: id }: ProposalAt): Promise<VendorProposalRow> {
    const row = await this.proposals.find({ id, projectId });
    if (!row) throw errors.notFound();
    return row;
  }

  /** One version as it stands once its vendor is held. */
  async on(
    principal: Principal,
    access: Access,
    at: ProposalAt,
    change: (held: HeldOption, row: VendorProposalRow) => Promise<void>,
  ): Promise<void> {
    const { projectId, proposalId: id } = at;
    await this.records.require(principal, access, projectId);
    const { vendorAssignmentId: optionId } = await this.require(at);
    await this.writes.on(principal, access, { projectId, optionId }, async (held) => {
      const row = await this.proposals.find({ id, projectId }, held.tx);
      if (!row) throw errors.notFound();
      await change(held, row);
    });
  }

  /** What a vendor costs AMPM is behind these, so every change of one is audited (permission-matrix §9). */
  async record(
    { projectId, tx }: Pick<HeldOption, "projectId" | "tx">,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor_proposal", projectId, ...event }, tx);
  }

  private async assertNoDraft({ projectId, option, tx }: HeldOption): Promise<void> {
    const where = { projectId, vendorAssignmentId: option.id, status: "draft" } as const;
    const [draft] = await this.proposals.list(where, tx);
    if (!draft) return;
    throw errors.conflict(
      `Version ${draft.versionNumber} for ${option.vendor.name} is a draft already. Change that one.`,
    );
  }

  /** The quote a price is built on is one of this vendor's for this work. */
  private async assertQuote(
    { projectId, option, tx }: HeldOption,
    quoteId: string | null,
  ): Promise<void> {
    if (quoteId === null) return;
    const quote = await this.quotes.find(projectId, quoteId, tx);
    if (quote?.vendorAssignmentId === option.id) return;
    const message = `Choose one of ${option.vendor.name}’s quotes for this`;
    throw errors.validation([{ path: "quoteId", message }]);
  }
}

/** A version in the model of whoever reads it. */
const view = (principal: Principal, row: VendorProposalRow): VendorProposalItem =>
  reachesCosts(principal, "read", row.projectId) ? toProposalWithCost(row) : toProposal(row);
