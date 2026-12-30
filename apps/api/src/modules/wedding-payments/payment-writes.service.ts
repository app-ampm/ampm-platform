import { Injectable } from "@nestjs/common";
import { errors, indiaDay, type AppError } from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { WeddingRow } from "../projects/wedding-projects.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

/** A wedding's payments held still by the transaction that changes them. */
export interface HeldPayments {
  readonly wedding: WeddingRow;
  readonly tx: Prisma.TransactionClient;
}

type Entity = "payment_milestone" | "invoice" | "payment";

/** The unique indexes a second use of a number runs into, and what a person is told. */
const NUMBER_TAKEN = [
  ["invoices_standing_issued_number_key", "That number is on another invoice of AMPM’s already"],
  [
    "invoices_standing_received_number_key",
    "That invoice is written down for this wedding already",
  ],
] as const;

/** The 409 of an invoice number that is already in use; null for any other error. */
function numberTaken(error: unknown): AppError | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return null;
  }
  const text = `${error.message} ${JSON.stringify(error.meta ?? {})}`;
  const taken = NUMBER_TAKEN.find(([index]) => text.includes(index));
  return taken ? errors.conflict(taken[1]) : null;
}

/** Refuses a day that has not come yet: money that moved, or a bill that came, is not in the future. */
export function assertDayCame(day: string | undefined, path: string, message: string): void {
  if (day === undefined || day <= indiaDay(new Date())) return;
  throw errors.validation([{ path, message }]);
}

/**
 * What every change of a wedding's milestones, invoices and payments goes through: the wedding is in reach, and
 * is held until the change is saved, so two payments on one milestone follow one another. A wedding that is
 * closed takes them still: its money may go on moving after the day.
 */
@Injectable()
export class PaymentWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly audit: AuditService,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (held: HeldPayments) => Promise<T>,
  ): Promise<T> {
    const wedding = await this.records.require(principal, access, projectId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const { status } = await this.records.lock(projectId, tx);
        return change({ wedding: { ...wedding, status }, tx });
      });
    } catch (error) {
      throw numberTaken(error) ?? error;
    }
  }

  /** Refuses a move permission-matrix §7 does not have (409, in the words given), or not for this person. */
  assertMove(
    principal: Principal,
    { wedding }: HeldPayments,
    move: {
      readonly entity: "payment_milestone" | "invoice";
      readonly from: string;
      readonly to: string;
      readonly refusal: string;
    },
  ): void {
    const { entity, from, to, refusal } = move;
    if (!hasTransition(entity, from, to)) throw errors.conflict(refusal);
    const target = { projectId: wedding.id };
    if (canTransition(toPolicyPrincipal(principal), entity, from, to, target) === null) {
      throw errors.forbidden();
    }
  }

  /** Every change of money, or of what is asked for, is audited with its wedding (permission-matrix §9). */
  async record(
    { wedding, tx }: { readonly wedding: Pick<WeddingRow, "id">; readonly tx: HeldPayments["tx"] },
    entityType: Entity,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType, projectId: wedding.id, ...event }, tx);
  }
}
