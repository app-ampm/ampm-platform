import { Injectable } from "@nestjs/common";
import type { MilestoneStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const MILESTONE_SELECT = {
  id: true,
  projectId: true,
  name: true,
  amount: true,
  dueDate: true,
  status: true,
  waiveReason: true,
  remindedAt: true,
  saidPaidAt: true,
  saidPaidOf: { select: { name: true } },
} as const satisfies Prisma.PaymentMilestoneSelect;

export type MilestoneRow = Prisma.PaymentMilestoneGetPayload<{ select: typeof MILESTONE_SELECT }>;

const OWED_SELECT = {
  id: true,
  projectId: true,
  amount: true,
  dueDate: true,
  status: true,
} as const satisfies Prisma.PaymentMilestoneSelect;

export type OwedByWedding = Prisma.PaymentMilestoneGetPayload<{ select: typeof OWED_SELECT }>;

/** What the team writes of one: its amount in rupees, to the paisa, and its day as "2027-01-15". */
export interface MilestoneData {
  readonly name: string;
  readonly amount: string | null;
  readonly dueDate: string | null;
}

type MilestonePatch = Partial<MilestoneData> & {
  readonly status?: MilestoneStatus;
  readonly waiveReason?: string | null;
  readonly remindedAt?: Date;
  readonly saidPaidAt?: Date | null;
  readonly saidPaidBy?: string | null;
  readonly deletedAt?: Date;
};

/** What the family said is settled, or asked again (D-326). */
export const NOT_SAID_PAID = { saidPaidAt: null, saidPaidBy: null } as const;

/** What the family said of an invoice goes once the milestone no longer waits for its money. */
const saidWith = ({ status }: MilestonePatch) =>
  status !== undefined && status !== "invoiced" ? NOT_SAID_PAID : {};

const inColumns = <T extends { readonly dueDate?: string | null }>({ dueDate, ...rest }: T) => ({
  ...rest,
  ...(dueDate === undefined ? {} : { dueDate: dueDate === null ? null : storedDay(dueDate) }),
});

/** Queries on `payment_milestones`. The caller has shown that it reaches the wedding. */
@Injectable()
export class MilestonesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's, in the order they fall due; what has no day comes last. */
  on(projectId: string, tx: Prisma.TransactionClient = this.prisma): Promise<MilestoneRow[]> {
    return tx.paymentMilestone.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      select: MILESTONE_SELECT,
    });
  }

  /** Every one of these weddings', by its amount and its day, for the report of their budgets (D-342). */
  ofWeddings(projectIds: readonly string[]): Promise<OwedByWedding[]> {
    return this.prisma.paymentMilestone.findMany({
      where: { projectId: { in: [...projectIds] }, deletedAt: null },
      select: OWED_SELECT,
    });
  }

  /** Those the family has still to pay, by name and by who wrote each. */
  unpaid(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ name: string; createdBy: string | null }[]> {
    return tx.paymentMilestone.findMany({
      where: { projectId, status: { in: ["pending", "invoiced"] }, deletedAt: null },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      select: { name: true, createdBy: true },
    });
  }

  find(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<MilestoneRow | null> {
    return tx.paymentMilestone.findFirst({
      where: { id, projectId, deletedAt: null },
      select: MILESTONE_SELECT,
    });
  }

  /** The wedding a milestone is on, for a reader who has only the milestone (a notice's link). */
  async weddingOf(id: string): Promise<string | null> {
    const row = await this.prisma.paymentMilestone.findFirst({
      where: { id, deletedAt: null },
      select: { projectId: true },
    });
    return row?.projectId ?? null;
  }

  count(projectId: string, tx: Prisma.TransactionClient): Promise<number> {
    return tx.paymentMilestone.count({ where: { projectId, deletedAt: null } });
  }

  async create(
    data: MilestoneData & { readonly projectId: string },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const row = await tx.paymentMilestone.create({
      data: { ...inColumns(data), createdBy: actorId },
      select: { id: true },
    });
    return row.id;
  }

  async update(
    id: string,
    patch: MilestonePatch,
    actorId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.paymentMilestone.update({
      where: { id },
      data: { ...inColumns(patch), ...saidWith(patch), updatedBy: actorId },
    });
  }

  /** Says the family is being reminded, unless somebody was first or they say it is paid; whether this call did. */
  async claimReminder(
    { id, remindedAt }: Pick<MilestoneRow, "id" | "remindedAt">,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.paymentMilestone.updateMany({
      where: { id, remindedAt, saidPaidAt: null, status: "invoiced", deletedAt: null },
      data: { remindedAt: now },
    });
    return count === 1;
  }
}
