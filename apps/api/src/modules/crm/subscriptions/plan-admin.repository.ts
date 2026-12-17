import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type {
  BillingType,
  PlanModuleAccess,
  PlanStatus,
  PlanType,
  Prisma,
  SubscriptionStatus,
} from "../../../generated/prisma/client.js";
import type { PlanModuleRow } from "./plans.repository.js";

/** A plan as TW-92 reads it: every field, its live modules, and its running subscriptions. */
export interface PlanAdminRow {
  readonly id: string;
  readonly planKey: string;
  readonly name: string;
  readonly planType: PlanType;
  readonly billingType: BillingType;
  readonly priceAmount: Prisma.Decimal;
  readonly termDays: number | null;
  readonly trialDays: number | null;
  readonly isDemo: boolean;
  readonly status: PlanStatus;
  readonly termsVersion: string | null;
  readonly updatedAt: Date;
  readonly modules: PlanModuleRow[];
  readonly runningSubscriptions: number;
}

/** The plan's own columns a create or edit writes (its modules are written apart). */
export interface PlanFieldsData {
  readonly name?: string;
  readonly planType?: PlanType;
  readonly billingType?: BillingType;
  readonly priceAmount?: Prisma.Decimal;
  readonly termDays?: number | null;
  readonly trialDays?: number | null;
  readonly isDemo?: boolean;
  readonly termsVersion?: string | null;
}

/** The subscription statuses that still hold a plan (TW-92 shows how many before a retire). */
const RUNNING: SubscriptionStatus[] = ["trial", "active", "expiring", "suspended"];

const ADMIN_SELECT = {
  id: true,
  planKey: true,
  name: true,
  planType: true,
  billingType: true,
  priceAmount: true,
  termDays: true,
  trialDays: true,
  isDemo: true,
  status: true,
  termsVersion: true,
  updatedAt: true,
  modules: {
    where: { deletedAt: null },
    orderBy: { moduleKey: "asc" },
    select: { moduleKey: true, accessLevel: true },
  },
  _count: {
    select: { subscriptions: { where: { deletedAt: null, status: { in: RUNNING } } } },
  },
} as const;

type Selected = Prisma.PlanGetPayload<{ select: typeof ADMIN_SELECT }>;

function toRow({ _count, ...plan }: Selected): PlanAdminRow {
  return { ...plan, runningSubscriptions: _count.subscriptions };
}

/** Plans as the Super Admin manages them (TW-92, D-219); soft deletes stay out. */
@Injectable()
export class PlanAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every plan: drafts, then active, then retired (the status's own order); by name within each. */
  async list(): Promise<PlanAdminRow[]> {
    const plans = await this.prisma.plan.findMany({
      where: { deletedAt: null },
      orderBy: [{ status: "asc" }, { name: "asc" }],
      select: ADMIN_SELECT,
    });
    return plans.map(toRow);
  }

  async find(id: string): Promise<PlanAdminRow | null> {
    const plan = await this.prisma.plan.findFirst({
      where: { id, deletedAt: null },
      select: ADMIN_SELECT,
    });
    return plan ? toRow(plan) : null;
  }

  async keyTaken(planKey: string): Promise<boolean> {
    return (await this.prisma.plan.count({ where: { planKey } })) > 0;
  }

  /** A new plan, always a draft (TW-92): it is sold only once published. */
  async create(
    data: Required<PlanFieldsData> & { readonly planKey: string },
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<string> {
    const plan = await client.plan.create({
      data: { ...data, status: "draft", createdBy: actorId },
      select: { id: true },
    });
    return plan.id;
  }

  async update(
    id: string,
    data: PlanFieldsData,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    await client.plan.update({ where: { id }, data: { ...data, updatedBy: actorId } });
  }

  /**
   * Make the plan's live modules exactly `modules`: a kept or returning key is upserted (its soft
   * delete lifted), a dropped one is soft-deleted, so the unique (plan, module) pair is never doubled.
   */
  async setModules(
    planId: string,
    modules: readonly { moduleKey: string; accessLevel: PlanModuleAccess }[],
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    const keys = modules.map((module) => module.moduleKey);
    await client.planModule.updateMany({
      where: { planId, deletedAt: null, moduleKey: { notIn: keys } },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
    for (const { moduleKey, accessLevel } of modules) {
      await client.planModule.upsert({
        where: { planId_moduleKey: { planId, moduleKey } },
        create: { planId, moduleKey, accessLevel, createdBy: actorId },
        update: { accessLevel, deletedAt: null, updatedBy: actorId },
      });
    }
  }

  /** Move the plan's status only from the given ones (a compare-and-swap); 1 when it moved. */
  async setStatus(
    id: string,
    from: PlanStatus[],
    to: PlanStatus,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<number> {
    const moved = await client.plan.updateMany({
      where: { id, deletedAt: null, status: { in: from } },
      data: { status: to, updatedBy: actorId },
    });
    return moved.count;
  }
}
