import { Injectable } from "@nestjs/common";
import {
  errors,
  isOnItsDay,
  type FunctionBackRequest,
  type FunctionReadiness,
  type WeddingReadiness,
} from "@ampm/core";
import { canMoveFunction, type FunctionDayMove } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { startOf } from "../functions/day-function.view.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import {
  WeddingFunctionsRepository,
  type FunctionDayStanding,
  type WeddingFunctionRow,
} from "../functions/wedding-functions.repository.js";
import type { LockedWedding } from "../projects/wedding-hotels.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { WeddingStatusService } from "../projects/wedding-status.service.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import type { FunctionAt } from "../readiness/function-standing.service.js";
import { Readiness } from "../readiness/readiness.service.js";
import { holdingUp, readinessNow } from "./readiness-now.js";

type Tx = Prisma.TransactionClient;

const ENTITY = "function";
/** Where a wedding stands when a function of it may begin; it is live from then on. */
const UNDER_WAY: ReadonlySet<LockedWedding["status"]> = new Set([
  "pre_production",
  "ready",
  "live",
]);

const NOT_YET = "This wedding isn’t getting ready yet, so nothing of it can go live";
const CLOSING = "This wedding is being closed, so nothing of it can go live again";

/** A function of a wedding that is held, at one moment. */
interface Held {
  readonly row: WeddingFunctionRow;
  readonly wedding: LockedWedding;
  readonly now: Date;
  readonly tx: Tx;
}

/** What a move makes of the function, and what the record keeps with it. */
interface FunctionMove {
  readonly to: FunctionDayStanding;
  readonly said?: Record<string, unknown>;
}

/** Whether a function has begun, in words for whoever wanted something else of it. */
const standsAs = ({ name, readinessStatus }: WeddingFunctionRow): string =>
  readinessStatus === "completed"
    ? `The ${name} is over. Take that back first.`
    : `The ${name} is going on already`;

/**
 * A function going live, being over, and the way back from each (matrix §7, AC-13.1, D-419). Whether one may go live is
 * asked of its checks at that moment, so an exception whose time is up never lets it through; the wedding goes live
 * with the first of them. Every move holds the wedding, and a way back says from where, so a second press does nothing.
 */
@Injectable()
export class FunctionDayMoves {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly status: WeddingStatusService,
    private readonly standing: StandingFunctions,
    private readonly functions: WeddingFunctionsRepository,
    private readonly checks: ChecksRepository,
    private readonly readiness: Readiness,
    private readonly audit: AuditService,
  ) {}

  async goLive(principal: Principal, access: Access, at: FunctionAt): Promise<WeddingReadiness> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const hasWeddingMoved = await this.write(at, async (held) => {
      const { row, wedding, now, tx } = held;
      if (row.wentLiveAt) throw errors.conflict(standsAs(row));
      assertMay(principal, at, "ready", "live", isOnItsDay(startOf(row), now));
      await this.assertCanBegin(held);
      const to = { readinessStatus: "live", wentLiveAt: now, endedAt: null } as const;
      await this.record(principal, at, { row, tx }, { to });
      return this.status.goLiveWith(projectId, wedding, staffId(principal), tx);
    });
    if (hasWeddingMoved) await this.status.moved(projectId, "wedding.live", staffId(principal));
    return this.readiness.read(principal, projectId);
  }

  async finish(principal: Principal, access: Access, at: FunctionAt): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(at, async ({ row, now, tx }) => {
      if (row.readinessStatus !== "live") {
        const isOver = row.readinessStatus === "completed";
        throw errors.conflict(`The ${row.name} ${isOver ? "is over already" : "isn’t going on"}`);
      }
      assertMay(principal, at, "live", "completed");
      const { wentLiveAt } = row;
      const to = { readinessStatus: "completed", wentLiveAt, endedAt: now } as const;
      await this.record(principal, at, { row, tx }, { to });
    });
    return this.readiness.read(principal, at.projectId);
  }

  async takeBack(
    principal: Principal,
    access: Access,
    at: FunctionAt,
    { from, reason }: FunctionBackRequest,
  ): Promise<WeddingReadiness> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(at, async ({ row, wedding, now, tx }) => {
      if (row.readinessStatus !== from) {
        throw errors.conflict(`The ${row.name} changed meanwhile; look again`);
      }
      assertMay(principal, at, from, from === "live" ? "ready" : "live");
      if (from === "completed") assertUnderWay(wedding, CLOSING);
      const to = from === "live" ? await this.beforeLive(at, now, tx) : backToLive(row);
      await this.record(principal, at, { row, tx }, { to, said: { reason } });
    });
    return this.readiness.read(principal, at.projectId);
  }

  /** What its checks say of it now, as if it had never begun. */
  private async beforeLive(
    { functionId }: FunctionAt,
    now: Date,
    tx: Tx,
  ): Promise<FunctionDayStanding> {
    const list = await this.checks.ofFunction(functionId, tx);
    const readinessStatus = readinessNow(list?.items ?? [], now);
    return { readinessStatus, wentLiveAt: null, endedAt: null };
  }

  /** Only a confirmed function of a wedding that is getting ready begins, and only with nothing required left open. */
  private async assertCanBegin({ row, wedding, now, tx }: Held): Promise<void> {
    const { id, name } = row;
    assertUnderWay(wedding, NOT_YET);
    if (row.status !== "confirmed") throw errors.conflict(`Confirm the ${name} first`);
    const checks = (await this.checks.ofFunction(id, tx))?.items ?? [];
    if (checks.length === 0) throw errors.conflict(`Give the ${name} its checks first`);
    const open = holdingUp(checks, now);
    if (open) throw errors.conflict(`${open}, so the ${name} can’t go live yet`);
  }

  private async record(
    principal: Principal,
    { projectId }: FunctionAt,
    { row, tx }: Pick<Held, "row" | "tx">,
    { to, said }: FunctionMove,
  ): Promise<void> {
    await this.functions.setDay(row.id, to, staffId(principal), tx);
    const before = { readiness: row.readinessStatus };
    const after = { readiness: to.readinessStatus, ...said };
    const event = { action: "update", entityType: ENTITY, entityId: row.id } as const;
    await this.audit.record({ ...event, projectId, before, after }, tx);
  }

  private write<T>(
    { projectId, functionId }: FunctionAt,
    change: (held: Held) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const wedding = await this.records.hold(projectId, tx);
      const row = await this.standing.requireOne(projectId, functionId, tx);
      return change({ row, wedding, now: new Date(), tx });
    });
  }
}

/** Refuses to let anything go on at a wedding that isn't under way: a function never goes on while its wedding is closed. */
function assertUnderWay({ status }: LockedWedding, why: string): void {
  if (status === "on_hold") throw errors.conflict("This wedding is on hold");
  if (!UNDER_WAY.has(status)) throw errors.conflict(why);
}

/** Refuses (403) whoever §7 doesn't name for this move, and Hospitality before the day itself. */
function assertMay(
  principal: Principal,
  { projectId }: FunctionAt,
  from: FunctionReadiness,
  to: FunctionReadiness,
  isItsDay = true,
): void {
  const may = (move: Pick<FunctionDayMove, "isItsDay">): boolean =>
    canMoveFunction(toPolicyPrincipal(principal), { projectId, from, to, ...move });
  if (may({ isItsDay })) return;
  throw errors.forbidden(
    may({ isItsDay: true })
      ? "Hospitality sets a function live on its day"
      : "Only whoever runs the wedding can do that",
  );
}

const backToLive = ({ wentLiveAt }: WeddingFunctionRow): FunctionDayStanding => ({
  readinessStatus: "live",
  wentLiveAt,
  endedAt: null,
});
