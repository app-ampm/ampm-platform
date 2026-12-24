import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingHoldRequest,
  type WeddingProjectStaffView,
  type WeddingProjectStatus,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalService } from "../../policy/principal.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingApprovals } from "../approvals/wedding-approvals.service.js";
import { type WeddingMoveNotice, WeddingNotices } from "./wedding-notices.js";
import {
  WeddingProjectsRepository,
  type WeddingRow,
  type WeddingStanding,
} from "./wedding-projects.repository.js";
import { WeddingProjectsService } from "./wedding-projects.service.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

const ENTITY = "wedding_project";
/** What a wedding that is not on hold holds of one: nothing (the table's CHECK). */
const NO_HOLD = { onHoldReason: null, onHoldClientMessage: null, statusBeforeHold: null } as const;

/** The statuses the Super Admin may move a wedding to as well; the others are its Project Manager's alone (§7). */
const TWO_CAN_MOVE: ReadonlySet<WeddingProjectStatus> = new Set(["planning", "on_hold"]);

interface Move {
  readonly to: WeddingStanding;
  /** What a caller hears when the wedding does not stand where this move starts (409). */
  readonly refusal: string;
  /** What must be true of the wedding besides where it stands; it refuses (409) saying what is missing. */
  readonly check?: () => Promise<void>;
  /** The status it had before the hold, for the one move that goes back to it. */
  readonly previousStatus?: WeddingProjectStatus | undefined;
  /** What the audit adds to the new status. */
  readonly said?: Record<string, unknown>;
  readonly notice: WeddingMoveNotice;
}

/**
 * A wedding's status, moved by its Project Manager or the Super Admin (permission-matrix §7, D-307): start
 * planning, take the plans to the family, get it ready once the key approvals are in (its Project Manager's
 * alone, D-318), put it on hold with a reason, resume it where it was. Each move is a compare-and-swap with its
 * audit in one transaction. Then the family's cached access is dropped, so it follows on their next request,
 * and the team and the family are told. The moves from getting ready to ready and on come with their modules.
 */
@Injectable()
export class WeddingStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingProjectsService,
    private readonly repository: WeddingProjectsRepository,
    private readonly team: WeddingTeamRepository,
    private readonly principals: PrincipalService,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
    private readonly approvals: WeddingApprovals,
  ) {}

  startPlanning(
    principal: Principal,
    access: Access,
    id: string,
  ): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, () => ({
      to: { status: "planning", ...NO_HOLD },
      refusal: "Planning has already started",
      notice: "wedding.planning_started",
    }));
  }

  /** The plans are ready for the family to decide on. */
  startApprovals(
    principal: Principal,
    access: Access,
    id: string,
  ): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, () => ({
      to: { status: "approvals", ...NO_HOLD },
      refusal: "Only a wedding that is being planned can move on to its approvals",
      notice: "wedding.approvals_started",
    }));
  }

  /** Its key approvals are in (matrix §7, D-318), so the work can be booked and built. */
  getReady(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, () => ({
      to: { status: "pre_production", ...NO_HOLD },
      refusal: "Only a wedding that is with the client can start getting ready",
      check: () => this.approvals.assertKeysIn(id),
      notice: "wedding.getting_ready",
    }));
  }

  hold(
    principal: Principal,
    access: Access,
    id: string,
    { reason, clientMessage }: WeddingHoldRequest,
  ): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, (row) => ({
      to: {
        status: "on_hold",
        onHoldReason: reason,
        onHoldClientMessage: clientMessage,
        statusBeforeHold: row.status,
      },
      refusal:
        row.status === "on_hold" ? "This wedding is already on hold" : "This wedding is closed",
      said: { reason, clientMessage },
      notice: "wedding.on_hold",
    }));
  }

  resume(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, ({ status, statusBeforeHold }) => ({
      // A wedding that is not on hold has nothing to go back to: the same status is no move at all.
      to: { status: statusBeforeHold ?? status, ...NO_HOLD },
      refusal: "This wedding is not on hold",
      previousStatus: statusBeforeHold ?? undefined,
      notice: "wedding.resumed",
    }));
  }

  private async move(
    principal: Principal,
    access: Access,
    id: string,
    plan: (row: WeddingRow) => Move,
  ): Promise<WeddingProjectStaffView> {
    const row = await this.repository.find(principal, access.scope, id);
    if (!row) throw errors.notFound();
    const move = plan(row);
    const { status: to } = move.to;
    const context = { projectId: id, previousStatus: move.previousStatus };
    if (!hasTransition(ENTITY, row.status, to, context)) throw errors.conflict(move.refusal);
    if (canTransition(toPolicyPrincipal(principal), ENTITY, row.status, to, context) === null) {
      throw errors.forbidden(
        TWO_CAN_MOVE.has(to)
          ? "Only the wedding's Project Manager or a Super Admin can do that"
          : "Only the wedding's Project Manager can do that",
      );
    }
    await move.check?.();
    const actorId = staffId(principal);
    const people = await this.team.people(id);
    await this.write(row, move, actorId);
    for (const userId of people.family) this.principals.invalidateEntitlements(userId);
    await this.notices.moved(id, move.notice, people, actorId);
    return this.weddings.get(principal, access, id);
  }

  private async write(row: WeddingRow, { to, said }: Move, actorId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const count = await this.repository.moveFrom(row, to, actorId, tx);
      if (count !== 1) throw errors.conflict("This wedding changed meanwhile; reload it");
      await this.audit.record(
        {
          action: "update",
          entityType: ENTITY,
          entityId: row.id,
          projectId: row.id,
          before: { status: row.status },
          after: { status: to.status, ...said },
        },
        tx,
      );
    });
  }
}
