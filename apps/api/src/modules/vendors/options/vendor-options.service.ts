import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorAssignmentStatus,
  type VendorOptionCancelRequest,
  type VendorOptionItem,
  type VendorOptionList,
  type VendorOptionsCreateRequest,
  type VendorOptionsSendRequest,
  type VendorOptionUpdateRequest,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { changesOf, isChanged } from "../../../common/changes.js";
import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { assertWeddingOpen } from "../../approvals/approval-requests.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorOptionChecks } from "./vendor-option-checks.service.js";
import { VendorOptionsReads, type OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionEndings } from "./vendor-option-endings.js";
import { VendorOptionNotices } from "./vendor-option-notices.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";
import { VendorPicksRepository } from "./vendor-picks.repository.js";

type Tx = Prisma.TransactionClient;

/** Once the family has chosen it, what it does is agreed, and the contract carries it from there. */
const STILL_OFFERED: readonly VendorAssignmentStatus[] = ["option", "shortlisted"];
const TWICE = "One of them is offered for this already. Look again";

/**
 * The vendors AMPM offers a wedding (TW-38, AC-08.1 to AC-08.3, D-330): adding them, changing what each would do,
 * sending them to the family, and taking one off. The family sees an option from the day it is sent. There is no
 * fewest and no most, and a vendor that is taken on those days is offered all the same, with a warning to the team.
 */
@Injectable()
export class VendorOptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly checks: VendorOptionChecks,
    private readonly reads: VendorOptionsReads,
    private readonly picks: VendorPicksRepository,
    private readonly endings: VendorOptionEndings,
    private readonly notices: VendorOptionNotices,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { vendorIds, ...work }: VendorOptionsCreateRequest,
  ): Promise<VendorOptionList> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const offer = { ...work, projectId };
    const ids = await this.write(async (tx) => {
      await this.records.hold(projectId, tx);
      await this.checks.assertFunction(projectId, work.functionId, tx);
      await this.checks.assertCanOffer(offer, vendorIds, tx);
      const added: string[] = [];
      for (const vendorId of vendorIds) {
        const option = { ...offer, vendorId };
        const { id } = await this.options.create(option, actorId, tx);
        await this.record({ action: "create", entityId: id, projectId, after: option }, tx);
        added.push(id);
      }
      return added;
    });
    return { items: await this.reads.some(principal, projectId, ids) };
  }

  async update(
    principal: Principal,
    access: Access,
    at: OptionAt,
    request: VendorOptionUpdateRequest,
  ): Promise<VendorOptionItem> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(async (tx) => {
      const row = await this.held(at, tx);
      const { functionId, scopeText, internalNotes, isPick } = row;
      const stored = { functionId, scopeText, internalNotes, isPick };
      const changes = changesOf<VendorOptionUpdateRequest>(stored, request);
      if (!isChanged(changes)) return;
      assertChangeable(row, changes.after);
      if (changes.after.functionId !== undefined) {
        await this.checks.assertFunction(at.projectId, changes.after.functionId, tx);
      }
      const actorId = staffId(principal);
      const patch = defined(changes.after);
      // One pick for the same work of the same function: the one before it gives way.
      if (patch.isPick ?? row.isPick) await this.picks.clear({ ...row, ...patch }, actorId, tx);
      await this.options.update(row.id, { isPick: row.isPick, ...patch }, actorId, tx);
      await this.record(
        { action: "update", entityId: row.id, projectId: at.projectId, ...changes },
        tx,
      );
    });
    return this.reads.one(principal, at);
  }

  /** Shows these to the family, all of them or none, and tells those who may answer. */
  async send(
    principal: Principal,
    access: Access,
    projectId: string,
    { optionIds }: VendorOptionsSendRequest,
  ): Promise<VendorOptionList> {
    await this.records.requireOpen(principal, access, projectId);
    await this.checks.assertSomebodyAnswers(projectId);
    const sent = { presentedAt: new Date(), presentedBy: staffId(principal) };
    await this.prisma.$transaction(async (tx) => {
      assertWeddingOpen(await this.records.hold(projectId, tx));
      await this.options.lock(optionIds, tx);
      const rows = await this.options.named(projectId, optionIds, tx);
      if (rows.length < optionIds.length) throw errors.notFound();
      for (const row of rows) {
        this.checks.assertReady(row);
        await this.options.update(row.id, sent, sent.presentedBy, tx);
        const after = { presentedAt: sent.presentedAt.toISOString() };
        await this.record({ action: "share", entityId: row.id, projectId, after }, tx);
      }
    });
    await this.notices.sent(projectId);
    return { items: await this.reads.some(principal, projectId, optionIds) };
  }

  /** Takes a vendor off the wedding, whatever the family said of it. The reason is the team's own. */
  async cancel(
    principal: Principal,
    access: Access,
    at: OptionAt,
    { reason }: VendorOptionCancelRequest,
  ): Promise<VendorOptionItem> {
    await this.records.requireOpen(principal, access, at.projectId);
    const { projectId } = at;
    await this.prisma.$transaction(async (tx) => {
      const { id, status } = await this.held(at, tx);
      if (!hasTransition("vendor_assignment", status, "cancelled")) throw errors.conflict(OVER);
      const caller = toPolicyPrincipal(principal);
      if (!canTransition(caller, "vendor_assignment", status, "cancelled", { projectId })) {
        throw errors.forbidden();
      }
      // The family no longer rings somebody who isn't theirs.
      const patch = { status: "cancelled", cancelReason: reason, shareContact: false } as const;
      await this.options.update(id, patch, staffId(principal), tx);
      await this.endings.ended(id, staffId(principal), tx);
      await this.record(
        { action: "update", entityId: id, projectId, before: { status }, after: patch },
        tx,
      );
    });
    return this.reads.one(principal, at);
  }

  /** The option of a wedding that still takes changes, both held still until the transaction ends. */
  private async held({ projectId, optionId }: OptionAt, tx: Tx): Promise<VendorOptionRow> {
    await this.records.hold(projectId, tx);
    await this.options.lock([optionId], tx);
    const row = await this.options.find(projectId, optionId, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** One transaction. Two people offering the same vendor at once is the same refusal as one after the other. */
  private async write<T>(change: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(change);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict(TWICE);
      }
      throw error;
    }
  }

  private async record(event: Omit<AuditInput, "entityType">, tx: Tx): Promise<void> {
    await this.audit.record({ entityType: "vendor_assignment", ...event }, tx);
  }
}

const OVER = "This vendor is off the wedding already";

/** What the family was shown keeps its function and its words; what they chose keeps what it does. */
function assertChangeable(row: VendorOptionRow, change: Partial<VendorOptionUpdateRequest>): void {
  const { functionId, scopeText, isPick } = change;
  if (isPick === true && !STILL_OFFERED.includes(row.status)) {
    throw errors.conflict("The family has decided on them, so there is nothing left to pick");
  }
  if (functionId === undefined && scopeText === undefined) return;
  if (!STILL_OFFERED.includes(row.status)) {
    throw errors.conflict(
      "What they do is settled. Take them off and offer them again to change it",
    );
  }
  if (row.presentedAt === null) return;
  if (functionId !== undefined) {
    throw errors.conflict(
      "The family has seen them for this function. Offer them again for another",
    );
  }
  if (scopeText === null) {
    throw errors.validation([
      { path: "scopeText", message: "The family reads this, so it can’t be empty" },
    ]);
  }
}

/** The fields that change, with none of them undefined. */
function defined(change: Partial<VendorOptionUpdateRequest>) {
  const { functionId, scopeText, internalNotes, isPick } = change;
  return {
    ...(isPick === undefined ? {} : { isPick }),
    ...(functionId === undefined ? {} : { functionId }),
    ...(scopeText === undefined ? {} : { scopeText }),
    ...(internalNotes === undefined ? {} : { internalNotes }),
  };
}
