import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_PAYMENT_MILESTONES,
  type MilestoneCreateRequest,
  type MilestoneUpdateRequest,
  type WeddingPayments,
} from "@ampm/core";
import { canMilestones, type MilestoneAction } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import { moneyToDecimalString } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { InvoicesRepository } from "./invoices.repository.js";
import { MilestoneStanding, type MilestoneNow } from "./milestone-standing.service.js";
import {
  MilestonesRepository,
  type MilestoneData,
  type MilestoneRow,
} from "./milestones.repository.js";
import { PaymentReads } from "./payment-reads.service.js";
import { PaymentWrites, type HeldPayments } from "./payment-writes.service.js";

/** One milestone of one wedding. */
export interface MilestoneAt {
  readonly projectId: string;
  readonly milestoneId: string;
}

const SAID_BY_INVOICE =
  "Its invoice says how much it is and when it is due. Cancel the invoice to change them.";
const LET_GO = "AMPM let this milestone go. Take it up again first.";

const asStored = ({ name, amount, dueDate }: MilestoneRow): MilestoneData => ({
  name,
  amount: amount && amount.toFixed(2),
  dueDate: dueDate && isoDay(dueDate),
});

const toStored = ({ amount, ...rest }: MilestoneUpdateRequest): Partial<MilestoneData> => ({
  ...rest,
  ...(amount === undefined ? {} : { amount: amount && moneyToDecimalString(amount) }),
});

function assertTakes(
  { milestone, invoice, entries }: MilestoneNow,
  change: Partial<MilestoneData>,
) {
  if (milestone.status === "waived") throw errors.conflict(LET_GO);
  const isSent = invoice !== null && invoice.status !== "draft";
  if (isSent && (change.amount !== undefined || change.dueDate !== undefined)) {
    throw errors.conflict(SAID_BY_INVOICE);
  }
  if (change.amount === null && entries.length > 0) {
    throw errors.conflict("Money was paid on it, so it keeps an amount");
  }
}

/**
 * The parts a wedding's client pays in (TW-82, D-325, permission-matrix §5.2): Finance and the Super Admin keep
 * them, Sales and the wedding's Project Manager read them. Each change answers with the wedding's payments as it
 * leaves them. What pays a milestone is `MilestonePayments`; its invoice is `IssuedInvoices`.
 */
@Injectable()
export class MilestonesService {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly reads: PaymentReads,
    private readonly standing: MilestoneStanding,
    private readonly milestones: MilestonesRepository,
    private readonly invoices: InvoicesRepository,
  ) {}

  create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: MilestoneCreateRequest,
  ): Promise<WeddingPayments> {
    return this.change(principal, access, projectId, "create", async (held) => {
      if ((await this.milestones.count(projectId, held.tx)) >= MAX_PAYMENT_MILESTONES) {
        throw errors.conflict(`A wedding holds ${MAX_PAYMENT_MILESTONES} milestones at most`);
      }
      const { name, amount, dueDate } = request;
      const data = { name, amount: amount && moneyToDecimalString(amount), dueDate };
      const id = await this.milestones.create({ projectId, ...data }, staffId(principal), held.tx);
      await this.writes.record(held, "payment_milestone", {
        action: "create",
        entityId: id,
        after: data,
      });
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
    request: MilestoneUpdateRequest,
  ): Promise<WeddingPayments> {
    return this.change(principal, access, projectId, "update", async (held) => {
      const now = await this.standing.now(held, milestoneId);
      const changes = changesOf<Partial<MilestoneData>>(asStored(now.milestone), toStored(request));
      if (!isChanged(changes)) return;
      assertTakes(now, changes.after);
      await this.patch(held, principal, milestoneId, changes);
      await this.standing.settle(held, milestoneId, staffId(principal));
    });
  }

  remove(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
  ): Promise<WeddingPayments> {
    return this.change(principal, access, projectId, "delete", async (held) => {
      const { milestone, entries } = await this.standing.now(held, milestoneId);
      const everInvoiced = await this.invoices.count({ paymentMilestoneId: milestoneId }, held.tx);
      if (entries.length > 0 || everInvoiced > 0) {
        throw errors.conflict("It has an invoice or a payment, so it stays. Let it go instead.");
      }
      const gone = { deletedAt: new Date() };
      await this.milestones.update(milestoneId, gone, staffId(principal), held.tx);
      const before = asStored(milestone);
      await this.writes.record(held, "payment_milestone", {
        action: "delete",
        entityId: milestoneId,
        before,
      });
    });
  }

  /** AMPM lets one go: nothing is owed on it any more, and an invoice nothing was paid on goes with it. */
  waive(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
    waiveReason: string,
  ): Promise<WeddingPayments> {
    return this.change(principal, access, projectId, "update", async (held) => {
      const { milestone, invoice } = await this.standing.now(held, milestoneId);
      this.writes.assertMove(principal, held, {
        entity: "payment_milestone",
        from: milestone.status,
        to: "waived",
        refusal:
          milestone.status === "paid" ? "This milestone is paid" : "AMPM let this one go already",
      });
      if (invoice?.status === "draft" || invoice?.status === "issued") {
        const patch = { status: "cancelled", cancelReason: waiveReason } as const;
        await this.invoices.update(invoice.id, patch, staffId(principal), held.tx);
        const before = { status: invoice.status };
        await this.writes.record(held, "invoice", {
          action: "update",
          entityId: invoice.id,
          before,
          after: patch,
        });
      }
      await this.patch(held, principal, milestoneId, {
        before: { status: milestone.status },
        after: { status: "waived", waiveReason },
      });
    });
  }

  /** Takes one up again that AMPM had let go; its invoice, if one still stands, decides where it goes. */
  restore(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
  ): Promise<WeddingPayments> {
    return this.change(principal, access, projectId, "update", async (held) => {
      const { milestone } = await this.standing.now(held, milestoneId);
      const { status, waiveReason } = milestone;
      const refusal = "AMPM hasn’t let this milestone go";
      if (status !== "waived") throw errors.conflict(refusal);
      const move = { entity: "payment_milestone", from: status, to: "pending", refusal } as const;
      this.writes.assertMove(principal, held, move);
      await this.patch(held, principal, milestoneId, {
        before: { status, waiveReason },
        after: { status: "pending", waiveReason: null },
      });
      await this.standing.settle(held, milestoneId, staffId(principal));
    });
  }

  private change(
    principal: Principal,
    access: Access,
    projectId: string,
    action: MilestoneAction,
    change: (held: HeldPayments) => Promise<void>,
  ): Promise<WeddingPayments> {
    return this.writes.on(principal, access, projectId, async (held) => {
      if (!canMilestones(toPolicyPrincipal(principal), action, projectId)) throw errors.forbidden();
      await change(held);
      return this.reads.after(held);
    });
  }

  private async patch(
    held: HeldPayments,
    principal: Principal,
    id: string,
    changes: {
      readonly before: object;
      readonly after: Parameters<MilestonesRepository["update"]>[1];
    },
  ): Promise<void> {
    await this.milestones.update(id, changes.after, staffId(principal), held.tx);
    await this.writes.record(held, "payment_milestone", {
      action: "update",
      entityId: id,
      ...changes,
    });
  }
}
