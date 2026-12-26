import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingHoldRequest,
  type WeddingProjectStaffView,
  type WeddingProjectStatus,
} from "@ampm/core";
import { canTransition, hasTransition, type PolicyPrincipal } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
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
import { WeddingRecords } from "./wedding-records.service.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

const ENTITY = "wedding_project";
/** What a wedding that is not on hold holds of one: nothing (the table's CHECK). */
const NO_HOLD = { onHoldReason: null, onHoldClientMessage: null, statusBeforeHold: null } as const;

/** The Super Admin, for whose move a refusal names them too; the other moves are the Project Manager's alone (§7). */
const SUPER_ADMIN: PolicyPrincipal = { type: "staff", roles: ["SA"] };

/** A status with nothing of a hold beside it. */
export const standingAt = (status: WeddingProjectStatus): WeddingStanding => ({
  status,
  ...NO_HOLD,
});

/** One move of a wedding's status, planned on where it stands. */
export interface WeddingMove {
  readonly to: WeddingStanding;
  /** What a caller hears when the wedding does not stand where this move starts (409). */
  readonly refusal: string;
  /**
   * What must be true of the wedding besides where it stands; it refuses (409) saying what is missing. It is asked once the
   * wedding is held, so that nothing that hangs on it changes between the answer and the move.
   */
  readonly check?: (tx: Prisma.TransactionClient) => Promise<void>;
  /** The status it had before the hold, for the one move that goes back to it. */
  readonly previousStatus?: WeddingProjectStatus | undefined;
  /** What changes with it, in the same transaction. */
  readonly along?: (actorId: string, tx: Prisma.TransactionClient) => Promise<void>;
  /** What the audit adds to the new status. */
  readonly said?: Record<string, unknown>;
  /** What somebody hears whose role never makes this move, where it is neither of the two below (403). */
  readonly forbidden?: string;
  readonly notice: WeddingMoveNotice;
}

/**
 * A wedding's status, moved by its Project Manager or the Super Admin (permission-matrix §7, D-307): start
 * planning, take the plans to the family, get it ready once the key approvals are in (its Project Manager's
 * alone, D-318), put it on hold with a reason, resume it where it was. Each move is a compare-and-swap with its
 * audit in one transaction. Then the family's cached access is dropped, so it follows on their next request,
 * and the team and the family are told. The moves of the wedding day are planned by `day-moves` (D-419) and made here.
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
    private readonly records: WeddingRecords,
  ) {}

  startPlanning(
    principal: Principal,
    access: Access,
    id: string,
  ): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, () => ({
      to: standingAt("planning"),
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
      to: standingAt("approvals"),
      refusal: "Only a wedding that is being planned can move on to its approvals",
      notice: "wedding.approvals_started",
    }));
  }

  /** Its key approvals are in (matrix §7, D-318), so the work can be booked and built. */
  getReady(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.move(principal, access, id, () => ({
      to: standingAt("pre_production"),
      refusal: "Only a wedding that is with the client can start getting ready",
      check: (tx) => this.approvals.assertKeysIn(id, tx),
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
      to: standingAt(statusBeforeHold ?? status),
      refusal: "This wedding is not on hold",
      previousStatus: statusBeforeHold ?? undefined,
      notice: "wedding.resumed",
    }));
  }

  /** Makes one move as this person, once `plan` has said what it is on the wedding as it stands. */
  async move(
    principal: Principal,
    access: Access,
    id: string,
    plan: (row: WeddingRow) => WeddingMove,
  ): Promise<WeddingProjectStaffView> {
    const row = await this.repository.find(principal, access.scope, id);
    if (!row) throw errors.notFound();
    const move = plan(row);
    const { status: to } = move.to;
    const context = { projectId: id, previousStatus: move.previousStatus };
    if (!hasTransition(ENTITY, row.status, to, context)) throw errors.conflict(move.refusal);
    if (canTransition(toPolicyPrincipal(principal), ENTITY, row.status, to, context) === null) {
      const isEithers = canTransition(SUPER_ADMIN, ENTITY, row.status, to, context) !== null;
      const whose = isEithers
        ? "Only the wedding's Project Manager or a Super Admin can do that"
        : "Only the wedding's Project Manager can do that";
      throw errors.forbidden(move.forbidden ?? whose);
    }
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      if (move.check) {
        await this.records.lock(id, tx);
        await move.check(tx);
      }
      await this.write(row, move, actorId, tx);
    });
    await this.moved(id, move.notice, actorId);
    return this.weddings.get(principal, access, id);
  }

  /**
   * The System's move of a wedding to live with the first of its functions that is (matrix §7, D-419), in the change of
   * that function; `held` is the wedding as its caller holds it. Answers whether it moved, so that `moved` says so once
   * the change is made. One that is live stays as it is.
   */
  async goLiveWith(
    projectId: string,
    held: Pick<WeddingRow, "status">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const from = { id: projectId, status: held.status };
    if (!canTransition({ type: "system" }, ENTITY, from.status, "live", { projectId }))
      return false;
    const to = standingAt("live");
    await this.write(from, { to, said: { with: "its first function" } }, actorId, tx);
    return true;
  }

  /** After a move: the family's access follows on their next request, and the wedding's people are told. */
  async moved(projectId: string, notice: WeddingMoveNotice, actorId: string): Promise<void> {
    const people = await this.team.people(projectId);
    for (const userId of people.family) this.principals.invalidateEntitlements(userId);
    await this.notices.moved(projectId, notice, people, actorId);
  }

  private async write(
    row: Pick<WeddingRow, "id" | "status">,
    { to, said, along }: Pick<WeddingMove, "to" | "said" | "along">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const count = await this.repository.moveFrom(row, to, actorId, tx);
    if (count !== 1) throw errors.conflict("This wedding changed meanwhile; reload it");
    await along?.(actorId, tx);
    const images = { before: { status: row.status }, after: { status: to.status, ...said } };
    await this.audit.record(
      { action: "update", entityType: ENTITY, entityId: row.id, projectId: row.id, ...images },
      tx,
    );
  }
}
