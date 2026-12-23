import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorProposalItem,
  type VendorProposalPlace,
  type VendorProposalShareRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests, type ApprovalTerms } from "../approvals/approval-requests.service.js";
import { BudgetVendorPrices } from "../budget/budget-vendor-prices.service.js";
import { assertOfferStands } from "../consultancy/day-checks.js";
import type { VendorOptionRow } from "../vendors/options/vendor-options.repository.js";
import { assertOnWedding, type HeldOption } from "../vendors/options/option-writes.service.js";
import {
  VendorProposalsRepository,
  type ProposalMove,
  type VendorProposalRow,
} from "./vendor-proposals.repository.js";
import { assertDraft, VendorProposals, type ProposalAt } from "./vendor-proposals.service.js";

const RECORD = "vendor_proposal";
const CHANGED = "This proposal changed a moment ago. Look again";

/** Refuses a price for a vendor the family doesn't know of yet, or one whose work is settled already. */
function assertCanBeAsked(option: VendorOptionRow): void {
  assertOnWedding(option);
  const { name } = option.vendor;
  if (option.presentedAt === null) {
    throw errors.conflict(`Send ${name} to the family first, then share a price`);
  }
  if (["option", "shortlisted", "selected"].includes(option.status)) return;
  throw errors.conflict(`${name} is under contract, so the price is settled`);
}

/**
 * Showing a version to the family and taking it back (AC-09.2, D-332). Sharing fixes the version, asks for the
 * family's answer, and says which line of the budget the price is for. The version that waited before it is asked
 * about no more; one they said yes to stands until they say yes to this one.
 */
@Injectable()
export class VendorProposalSharing {
  constructor(
    private readonly service: VendorProposals,
    private readonly proposals: VendorProposalsRepository,
    private readonly prices: BudgetVendorPrices,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
  ) {}

  async share(
    principal: Principal,
    access: Access,
    at: ProposalAt,
    { budget, answerBy }: VendorProposalShareRequest,
  ): Promise<VendorProposalItem> {
    const { validUntil: lastDay } = await this.service.require(at);
    const terms = await this.requests.terms(at.projectId, RECORD, { answerBy, lastDay });
    await this.service.on(principal, access, at, async (held, row) => {
      assertDraft(row);
      assertCanBeAsked(held.option);
      assertOfferStands(row.validUntil);
      await this.put(principal, held, row, { budget, terms });
    });
    await this.notices.askedTogether(at.projectId, [
      { recordType: RECORD, recordId: at.proposalId },
    ]);
    return this.service.one(principal, at);
  }

  /** Takes back a version the family hasn't answered: they are asked no more, and keep nothing to answer. */
  async withdraw(
    principal: Principal,
    access: Access,
    at: ProposalAt,
  ): Promise<VendorProposalItem> {
    await this.service.on(principal, access, at, async (held, row) => {
      if (row.status !== "shared") {
        throw errors.conflict("The family isn’t deciding on this version");
      }
      await this.close(held, row, "withdrawn", staffId(principal));
    });
    return this.service.one(principal, at);
  }

  /** Ends the question about a version that waits, inside a change that holds its vendor. */
  async close(
    held: Pick<HeldOption, "projectId" | "tx">,
    row: VendorProposalRow,
    status: "withdrawn" | "superseded",
    actorId: string,
  ): Promise<void> {
    if (row.approvalId !== null) {
      await this.requests.end([row.approvalId], "closed", actorId, held.tx);
    }
    await this.move(held, row, { status }, actorId);
  }

  /** Moves a version on, and writes it down; 409 when somebody moved it meanwhile. */
  async move(
    held: Pick<HeldOption, "projectId" | "tx">,
    row: VendorProposalRow,
    to: ProposalMove,
    actorId: string,
  ): Promise<void> {
    if (!(await this.proposals.move(row, to, actorId, held.tx))) throw errors.conflict(CHANGED);
    const action =
      to.status === "shared" ? "share" : to.status === "accepted" ? "approve" : "update";
    await this.service.record(held, {
      action,
      entityId: row.id,
      before: { status: row.status },
      after: to,
    });
  }

  private async put(
    principal: Principal,
    held: HeldOption,
    row: VendorProposalRow,
    { budget, terms }: { readonly budget: VendorProposalPlace; readonly terms: ApprovalTerms },
  ): Promise<void> {
    const { projectId, option, tx } = held;
    const actorId = staffId(principal);
    const earlier = await this.proposals.list({ projectId, vendorAssignmentId: option.id }, tx);
    assertSameLine(earlier, budget);
    const replaces = await this.replaceEarlier(held, earlier, actorId);
    const ask = {
      vendorAssignmentId: option.id,
      title: row.title,
      functionId: option.functionId,
      amount: row.clientAmount,
    };
    const budgetLineId = await this.prices.place(principal, held, budget, ask);
    const approvalId = await this.requests.open(
      {
        projectId,
        recordType: RECORD,
        recordId: row.id,
        versionNumber: row.versionNumber,
        requestedByUserId: actorId,
        replaces,
      },
      terms,
      actorId,
      tx,
    );
    const shared = { sharedAt: new Date(), sharedBy: actorId, approvalId, budgetLineId };
    await this.move(held, row, { status: "shared", ...shared }, actorId);
  }

  /** The versions this one takes the place of; answers the approval of the one that waited, if one did. */
  private async replaceEarlier(
    held: HeldOption,
    earlier: readonly VendorProposalRow[],
    actorId: string,
  ): Promise<string | null> {
    const waiting = earlier.find(({ status }) => status === "shared");
    if (waiting?.approvalId) {
      await this.requests.end([waiting.approvalId], "replaced", actorId, held.tx);
    }
    const over = earlier.filter(({ status }) =>
      ["shared", "declined", "revision_requested"].includes(status),
    );
    for (const row of over) await this.move(held, row, { status: "superseded" }, actorId);
    return waiting?.approvalId ?? null;
  }
}

/**
 * A new price for a vendor the family said yes to is for the same line: on another one, both prices would be in the
 * budget once they said yes again.
 */
function assertSameLine(earlier: readonly VendorProposalRow[], place: VendorProposalPlace): void {
  const accepted = earlier.find(({ status }) => status === "accepted");
  const line = accepted?.budgetLine;
  if (!line || line.deletedAt !== null) return;
  if ("lineId" in place && place.lineId === line.id) return;
  throw errors.conflict(
    `The family said yes to an earlier version for “${line.title}”, so this one is for that line too`,
  );
}
