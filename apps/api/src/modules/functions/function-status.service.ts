import { Injectable } from "@nestjs/common";
import { errors, type FunctionStatus, type WeddingFunction } from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  WeddingFunctionsRepository,
  type WeddingFunctionRow,
} from "./wedding-functions.repository.js";
import { toWeddingFunction } from "./wedding-functions.view.js";
import { WeddingFunctionsService } from "./wedding-functions.service.js";

const ENTITY = "function";

/** What someone hears whose role may move a function, but not this way (permission-matrix §7). */
const NOT_THEIRS: Readonly<Record<"confirmed" | "cancelled", string>> = {
  confirmed: "Only the wedding's Project Manager can confirm a function",
  cancelled: "Only the wedding's Project Manager or a Super Admin can cancel a function",
};

/** One that is going on, or over, happened: it is taken back before it is cancelled (D-419). */
function assertNotBegun({ name, wentLiveAt, endedAt }: WeddingFunctionRow): void {
  if (wentLiveAt === null) return;
  const stands = endedAt === null ? "is going on now" : "is over";
  throw errors.conflict(`The ${name} ${stands}. Take that back first.`);
}

/**
 * A function's status (permission-matrix §7): its wedding's Project Manager confirms it, and they or a Super
 * Admin cancel it. Cancelling is final and keeps the record with the date (AC-07.4): its programme stays,
 * the team and the family still see it, and nothing about it changes again.
 */
@Injectable()
export class FunctionStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsService,
    private readonly repository: WeddingFunctionsRepository,
    private readonly audit: AuditService,
  ) {}

  async move(
    principal: Principal,
    access: Access,
    { projectId, id }: { readonly projectId: string; readonly id: string },
    to: Exclude<FunctionStatus, "planned">,
  ): Promise<WeddingFunction> {
    await this.records.requireOpen(principal, access, projectId);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.functions.requireStanding({ projectId, tx }, id);
      const { status } = row;
      if (to === "cancelled") assertNotBegun(row);
      if (!hasTransition(ENTITY, status, to)) {
        throw errors.conflict("This function is already confirmed");
      }
      if (!canTransition(toPolicyPrincipal(principal), ENTITY, status, to, { projectId })) {
        throw errors.forbidden(NOT_THEIRS[to]);
      }
      const cancelledAt = to === "cancelled" ? new Date() : null;
      const moved = await this.repository.update(
        id,
        { status: to, cancelledAt },
        staffId(principal),
        tx,
      );
      const images = { before: { status }, after: { status: to } };
      await this.audit.record(
        { action: "update", entityType: ENTITY, entityId: id, projectId, ...images },
        tx,
      );
      return moved;
    });
    return toWeddingFunction(row);
  }
}
