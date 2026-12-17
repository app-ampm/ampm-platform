import { Injectable } from "@nestjs/common";
import {
  errors,
  planPublishGaps,
  type PlanAdminList,
  type PlanAdminView,
  type PlanCreateRequest,
  type PlanStatus,
  type PlanUpdateRequest,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { PlanAdminRepository } from "./plan-admin.repository.js";
import { newPlanFields, planFieldsOf, toPlanAdminView } from "./plan-admin.view.js";

/** A status change TW-92 offers: the statuses it may leave and the one it reaches. */
interface StatusMove {
  readonly from: PlanStatus[];
  readonly to: PlanStatus;
}
const PUBLISH: StatusMove = { from: ["draft", "retired"], to: "active" };
const RETIRE: StatusMove = { from: ["active"], to: "retired" };

/**
 * Plan administration (TW-92, D-219): the Super Admin creates a plan as a draft, edits any field but
 * its key, publishes it once a client could buy it knowingly (`planPublishGaps`), and retires it, which
 * stops its sale but leaves it on the subscriptions that hold it. The route guards decide who (§5.2:
 * SA writes; SM and FA read). Every write is audited in its own transaction.
 */
@Injectable()
export class PlanAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlanAdminRepository,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<PlanAdminList> {
    return { items: (await this.plans.list()).map(toPlanAdminView) };
  }

  async get(id: string): Promise<PlanAdminView> {
    const row = await this.plans.find(id);
    if (!row) throw errors.notFound("No such plan");
    return toPlanAdminView(row);
  }

  async create(request: PlanCreateRequest, actorId: string): Promise<PlanAdminView> {
    if (await this.plans.keyTaken(request.planKey)) {
      throw errors.conflict("Another plan already uses this key");
    }
    const id = await this.prisma.$transaction(async (tx) => {
      const planId = await this.plans.create(newPlanFields(request), actorId, tx);
      await this.plans.setModules(planId, request.modules, actorId, tx);
      const after = { ...request, price: request.price.minor, status: "draft" };
      await this.audit.record(
        { action: "create", entityType: "plan", entityId: planId, after },
        tx,
      );
      return planId;
    });
    return this.get(id);
  }

  async update(id: string, request: PlanUpdateRequest, actorId: string): Promise<PlanAdminView> {
    const before = await this.get(id);
    await this.prisma.$transaction(async (tx) => {
      await this.plans.update(id, planFieldsOf(request), actorId, tx);
      if (request.modules) await this.plans.setModules(id, request.modules, actorId, tx);
      const was = new Map<string, unknown>(Object.entries(before));
      const beforeImage = Object.fromEntries(
        Object.keys(request).map((key) => [key, was.get(key)]),
      );
      await this.audit.record(
        { action: "update", entityType: "plan", entityId: id, before: beforeImage, after: request },
        tx,
      );
    });
    return this.get(id);
  }

  /** Put the plan on sale: refused while a client could not buy it knowingly. */
  async publish(id: string, actorId: string): Promise<PlanAdminView> {
    const plan = await this.get(id);
    const gaps = planPublishGaps(plan);
    if (gaps.length > 0) throw errors.conflict(`Not ready to publish: ${gaps.join("; ")}`);
    return this.move(plan, PUBLISH, actorId);
  }

  /** Stop selling the plan; the subscriptions that hold it keep it. */
  async retire(id: string, actorId: string): Promise<PlanAdminView> {
    return this.move(await this.get(id), RETIRE, actorId);
  }

  private async move(plan: PlanAdminView, move: StatusMove, actorId: string) {
    if (!move.from.includes(plan.status)) {
      throw errors.conflict(`A ${plan.status} plan cannot become ${move.to}`);
    }
    await this.prisma.$transaction(async (tx) => {
      const moved = await this.plans.setStatus(plan.id, move.from, move.to, actorId, tx);
      if (moved !== 1) throw errors.conflict("The plan changed meanwhile; reload it");
      await this.audit.record(
        {
          action: "update",
          entityType: "plan",
          entityId: plan.id,
          before: { status: plan.status },
          after: { status: move.to },
        },
        tx,
      );
    });
    return this.get(plan.id);
  }
}
