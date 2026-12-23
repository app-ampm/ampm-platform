import { Injectable } from "@nestjs/common";
import {
  dueFault,
  errors,
  isVendorGoingAhead,
  MAX_VENDOR_DELIVERABLES,
  type VendorAssignmentStatus,
  type VendorDeliverableCreateRequest,
  type VendorDeliverableMoveRequest,
  type VendorDeliverableUpdateRequest,
  type VendorDelivery,
} from "@ampm/core";
import { canReadDeliverables, deliverableMoves, isDeliverableMove } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { OptionWrites, type HeldOption } from "../vendors/options/option-writes.service.js";
import { VendorOptionChecks } from "../vendors/options/vendor-option-checks.service.js";
import type { OptionAt } from "../vendors/options/vendor-options-reads.service.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import {
  VendorDeliverablesRepository,
  type DeliverableRow,
  type DeliverableStep,
} from "./vendor-deliverables.repository.js";
import { termsOf, toDelivery, toStored, type DeliverableTerms } from "./vendor-delivery.view.js";
import { VendorStanding } from "./vendor-standing.service.js";

/** One thing one vendor of one wedding brings. */
export interface DeliverableAt extends OptionAt {
  readonly deliverableId: string;
}

const ACCEPTED = "This is accepted, so it stays as it is. Send it back first to change it";
const MOVED = "This isn’t where you last saw it. Look again";

/**
 * What each vendor of a wedding brings, from the day the family chooses it to the day it is finished (TW-63, D-335).
 * The Vendor Coordinator and the wedding's Project Manager keep the list; Hospitality marks what arrived; and only
 * the Project Manager accepts it, or sends it back (permission-matrix §7). Every change answers with the whole list.
 */
@Injectable()
export class VendorDeliverables {
  constructor(
    private readonly records: WeddingRecords,
    private readonly writes: OptionWrites,
    private readonly options: VendorOptionsRepository,
    private readonly checks: VendorOptionChecks,
    private readonly deliverables: VendorDeliverablesRepository,
    private readonly standing: VendorStanding,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, at: OptionAt): Promise<VendorDelivery> {
    await this.records.require(principal, access, at.projectId);
    if (!canReadDeliverables(toPolicyPrincipal(principal), at.projectId)) throw errors.forbidden();
    return this.read(at);
  }

  async add(
    principal: Principal,
    access: Access,
    at: OptionAt,
    request: VendorDeliverableCreateRequest,
  ): Promise<VendorDelivery> {
    await this.writes.on(principal, access, at, async (held) => {
      assertTakesWork(held.option.status);
      await this.checks.assertFunction(at.projectId, request.functionId, held.tx);
      if ((await this.deliverables.list(at.optionId, held.tx)).length >= MAX_VENDOR_DELIVERABLES) {
        throw errors.conflict(`One vendor brings ${MAX_VENDOR_DELIVERABLES} things at most`);
      }
      const on = { projectId: at.projectId, vendorAssignmentId: at.optionId };
      const actorId = staffId(principal);
      const id = await this.deliverables.create(on, toStored(request), actorId, held.tx);
      const after = { vendorAssignmentId: at.optionId, ...request };
      await this.record(held, { action: "create", entityId: id, after });
    });
    return this.read(at);
  }

  async update(
    principal: Principal,
    access: Access,
    at: DeliverableAt,
    request: VendorDeliverableUpdateRequest,
  ): Promise<VendorDelivery> {
    await this.writes.on(principal, access, at, async (held) => {
      const row = await this.require(held, at.deliverableId);
      if (row.status === "accepted") throw errors.conflict(ACCEPTED);
      const stored = termsOf(row);
      const { before, after } = changesOf<Partial<DeliverableTerms>>(stored, request);
      if (!isChanged({ before, after })) return;
      const next = { ...stored, ...after };
      const fault = dueFault(next.dueDate, next.dueTime);
      if (fault) throw errors.validation([fault]);
      if (after.functionId) {
        await this.checks.assertFunction(at.projectId, after.functionId, held.tx);
      }
      await this.deliverables.update(row.id, toStored(next), staffId(principal), held.tx);
      await this.record(held, { action: "update", entityId: row.id, before, after });
    });
    return this.read(at);
  }

  /** Moves one on, and the vendor with it when this is the first of its work that is under way. */
  async move(
    principal: Principal,
    access: Access,
    at: DeliverableAt,
    request: VendorDeliverableMoveRequest,
  ): Promise<VendorDelivery> {
    await this.writes.on(principal, access, at, async (held) => {
      const { id, status } = await this.require(held, at.deliverableId);
      if (!isDeliverableMove(status, request.to)) throw errors.conflict(MOVED);
      const moves = deliverableMoves(toPolicyPrincipal(principal), at.projectId, status);
      if (!moves.includes(request.to)) throw errors.forbidden();
      const actorId = staffId(principal);
      const step = stepOf(request, actorId, new Date());
      await this.deliverables.update(id, step, actorId, held.tx);
      const reason = request.to === "rejected" ? { toPutRight: request.reason } : {};
      await this.record(held, {
        action: request.to === "accepted" ? "approve" : "update",
        entityId: id,
        before: { status },
        after: { status: request.to, ...reason },
      });
      await this.standing.follow(held, actorId);
    });
    return this.read(at);
  }

  /** Takes off one that was never to come. */
  async remove(principal: Principal, access: Access, at: DeliverableAt): Promise<VendorDelivery> {
    await this.writes.on(principal, access, at, async (held) => {
      const row = await this.require(held, at.deliverableId);
      await this.deliverables.update(
        row.id,
        { deletedAt: new Date() },
        staffId(principal),
        held.tx,
      );
      const before = { ...termsOf(row), status: row.status };
      await this.record(held, { action: "delete", entityId: row.id, before });
    });
    return this.read(at);
  }

  /** The vendor's whole list as it stands; the 404 of a vendor the wedding has none such of. */
  async read({ projectId, optionId }: OptionAt): Promise<VendorDelivery> {
    const [option, rows] = await Promise.all([
      this.options.find(projectId, optionId),
      this.deliverables.list(optionId),
    ]);
    if (!option) throw errors.notFound();
    return toDelivery(rows, option);
  }

  /** One of a vendor whose list still takes changes. */
  private async require({ option, tx }: HeldOption, id: string): Promise<DeliverableRow> {
    const row = await this.deliverables.find(option.id, id, tx);
    if (!row) throw errors.notFound();
    assertTakesWork(option.status);
    return row;
  }

  private async record(
    { projectId, tx }: HeldOption,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor_deliverable", projectId, ...event }, tx);
  }
}

/** A vendor's work is listed from the family's yes until it is finished or comes off the wedding. */
function assertTakesWork(status: VendorAssignmentStatus): void {
  if (isVendorGoingAhead(status)) return;
  if (status === "completed") throw errors.conflict("They are finished, so this stays as it is");
  if (status === "cancelled" || status === "declined") {
    throw errors.conflict("They are off the wedding, so this stays as it is");
  }
  throw errors.conflict("The family hasn’t chosen them yet");
}

/** What a move leaves on the deliverable: who saw it arrive, who found it right, and what to put right. */
function stepOf(
  request: VendorDeliverableMoveRequest,
  actorId: string,
  now: Date,
): DeliverableStep {
  switch (request.to) {
    case "in_progress":
      return { status: request.to, deliveredAt: null, deliveredBy: null, toPutRight: null };
    case "delivered":
      return { status: request.to, deliveredAt: now, deliveredBy: actorId, toPutRight: null };
    case "accepted":
      return { status: request.to, acceptedAt: now, acceptedBy: actorId };
    case "rejected":
      return {
        status: request.to,
        toPutRight: request.reason,
        acceptedAt: null,
        acceptedBy: null,
      };
  }
}
