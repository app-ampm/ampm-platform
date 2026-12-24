import {
  errors,
  hasDayPassed,
  type BookingMilestoneCreateRequest,
  type BookingMilestoneStatus,
  type BookingMilestoneType,
  type BookingMilestoneUpdateRequest,
} from "@ampm/core";

import type { AppLogger } from "../../common/logger.service.js";
import type { Access } from "../../common/request-context.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { DomainEvent, EventBus } from "../../jobs/event-bus.js";
import type { Principal } from "../../policy/principal.types.js";
import type { MilestoneEvent } from "./booking-milestones.events.js";
import { moneyToDecimalString } from "../../common/money.js";
import type {
  BookingMilestoneEditPatch,
  BookingMilestoneRow,
  BookingMilestoneWriteData,
} from "./booking-milestones.repository.js";
import type { EnquiryRow } from "./enquiries.repository.js";

const PAYMENT_MILESTONE_TYPES: ReadonlySet<BookingMilestoneType> = new Set<BookingMilestoneType>([
  "advance_paid",
  "balance_due",
]);

/** A payment milestone records money moving (offline bank transfer, v1); completing it emits `paid`. */
export function isPaymentMilestone(type: BookingMilestoneType): boolean {
  return PAYMENT_MILESTONE_TYPES.has(type);
}

/** Create request → write row: the single money object drives both the amount and currency columns; the
 *  project is inherited from the enquiry (never the request), to be back-filled by Module E (GP-27). A
 *  new milestone carries no document: the signed contract is attached by upload (D-132), and a wedding's own
 *  contract finds its milestone when it is signed (D-324). */
export function buildMilestoneWrite(
  request: BookingMilestoneCreateRequest,
  enquiry: EnquiryRow,
): BookingMilestoneWriteData {
  return {
    enquiryId: enquiry.id,
    projectId: enquiry.projectId,
    milestoneType: request.milestoneType,
    dueAt: request.dueAt ? new Date(request.dueAt) : null,
    amount: request.amount ? moneyToDecimalString(request.amount) : null,
    currency: request.amount ? request.amount.currency : null,
    contractId: null,
    documentId: null,
  };
}

/** Refuses a contract named by hand: only signing it on its wedding puts it here, which is what the enquiry's
 *  confirmation rests on (AC-05.6, D-324). The app has only ever sent none. */
export function assertNoContractNamed({
  contractId,
}: Pick<BookingMilestoneUpdateRequest, "contractId">): void {
  if (!contractId) return;
  const message = "A contract joins its milestone when it is signed on the wedding";
  throw errors.validation([{ path: "contractId", message }]);
}

/** Whether a due date is over in India; a milestone with none never is. */
function isPastDue(dueAt: Date | null, now: Date): boolean {
  return dueAt !== null && hasDayPassed(dueAt.toISOString().slice(0, 10), now);
}

/** The defined fields of a milestone edit (an omitted field untouched); the money object drives both the
 *  amount and currency columns together, so clearing the amount clears the currency. A new due date is owed
 *  a new reminder (D-265), and an overdue milestone given a day still to come, or none, is pending again
 *  (D-274): the sweep marks it once more if that day passes too. */
export function buildMilestoneEditPatch(
  request: BookingMilestoneUpdateRequest,
  current: Pick<BookingMilestoneRow, "dueAt" | "status">,
  now: Date,
): BookingMilestoneEditPatch {
  const patch: {
    status?: "pending";
    dueAt?: Date | null;
    clientRemindedAt?: null;
    amount?: string | null;
    currency?: string | null;
  } = {};
  if (request.dueAt !== undefined) {
    patch.dueAt = request.dueAt ? new Date(request.dueAt) : null;
    if (patch.dueAt?.getTime() !== current.dueAt?.getTime()) patch.clientRemindedAt = null;
    if (current.status === "overdue" && !isPastDue(patch.dueAt, now)) patch.status = "pending";
  }
  if (request.amount !== undefined) {
    patch.amount = request.amount ? moneyToDecimalString(request.amount) : null;
    patch.currency = request.amount ? request.amount.currency : null;
  }
  return patch;
}

/** The §9 before/after image of a milestone edit — every editable field (the FA-managed amount included,
 *  a CLIENT column, so it is safe to record), so the audit trail shows what the amount changed from/to. */
export function editMilestoneAuditImage(
  current: BookingMilestoneRow,
  patch: BookingMilestoneEditPatch,
) {
  const amountOf = (value: Prisma.Decimal | null): string | null =>
    value === null ? null : value.toString();
  const isoOf = (value: Date | null): string | null =>
    value === null ? null : value.toISOString();
  return {
    before: {
      status: current.status,
      dueAt: isoOf(current.dueAt),
      amount: amountOf(current.amount),
    },
    after: {
      status: patch.status ?? current.status,
      dueAt: patch.dueAt === undefined ? isoOf(current.dueAt) : isoOf(patch.dueAt),
      amount: patch.amount === undefined ? amountOf(current.amount) : patch.amount,
    },
  };
}

/** A `contract_signed` milestone is done only with its signed contract attached (D-132): a done milestone
 *  is read-only, so marking it done first would leave the enquiry no way to reach `confirmed`. */
export function assertContractAttached(
  milestone: BookingMilestoneRow,
  to: BookingMilestoneStatus,
): void {
  if (to === "done" && milestone.milestoneType === "contract_signed" && !milestone.documentId) {
    throw errors.conflict("Attach the signed contract before marking this milestone done");
  }
}

/** Throws a conflict when a compare-and-swap write changed no rows (the milestone moved underneath us). */
export function assertMilestoneChanged(changed: number): void {
  if (changed === 0) {
    throw errors.conflict(
      "The milestone changed while you were working on it; reload and try again",
    );
  }
}

/** The staff scope over milestones from the guard's decision: an `assigned` PM reaches only milestones
 *  whose enquiry is in their projects (via the enquiry relation, since milestones carry a nullable
 *  project_id); SA/SM/HT/FA read all. */
export function milestoneScope(
  principal: Principal,
  access: Access,
): Prisma.BookingMilestoneWhereInput {
  if (access.scope === "assigned" && principal.type === "staff") {
    const projectIds = principal.memberships.map((membership) => membership.projectId);
    return { deletedAt: null, enquiry: { projectId: { in: projectIds } } };
  }
  return { deletedAt: null };
}

/** Emit a milestone event best-effort after the write commits; a failure is logged, never fatal (the
 *  handler-less seam for Module E/F/reporting). */
export async function emitMilestoneEvent(
  bus: EventBus,
  logger: AppLogger,
  event: DomainEvent<MilestoneEvent>,
  milestone: { id: string; enquiryId: string; milestoneType: BookingMilestoneType },
): Promise<void> {
  const payload: MilestoneEvent = {
    milestoneId: milestone.id,
    enquiryId: milestone.enquiryId,
    milestoneType: milestone.milestoneType,
  };
  await bus.emit(event, payload).catch(() =>
    logger.warn("consultancy.milestone.event_failed", {
      milestoneId: milestone.id,
      event: event.name,
    }),
  );
}
