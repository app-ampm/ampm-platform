import { Injectable } from "@nestjs/common";
import {
  addDays,
  errors,
  GUEST_MESSAGE_HOURS,
  indiaDay,
  type GuestReminders,
  type GuestRemindersRequest,
} from "@ampm/core";

import { changesOf, isChanged } from "../../../common/changes.js";
import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import {
  InvitationsRepository,
  type InvitationRow,
} from "../../invitations/invitations.repository.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestBatchPlans } from "./guest-batch-plan.service.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { GuestReminderDays, type HomeDue } from "./guest-reminder-days.service.js";
import { GuestRemindersRepository } from "./guest-reminders.repository.js";

type Tx = Prisma.TransactionClient;

const NOT_A_REMINDER = "Choose one of the wedding’s reminders";
const WHOSE_WORDS = "Say whose words the households of both sides, or of neither, read";

/** Whether an invitation's words can go: the family said yes, and did not take it back. */
export const isAgreed = ({ status, versions }: InvitationRow): boolean =>
  status === "approved" && versions.some((version) => version.status === "approved");

/** How a wedding reminds the homes that have not answered, as the RSVP team sets it (TW-41, D-375). */
@Injectable()
export class GuestRemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly invitations: InvitationsRepository,
    private readonly plans: GuestBatchPlans,
    private readonly reminders: GuestRemindersRepository,
    private readonly days: GuestReminderDays,
    private readonly audit: GuestAudit,
    private readonly clock: GuestMessageClock,
  ) {}

  async get(principal: Principal, access: Access, projectId: string): Promise<GuestReminders> {
    const { dateTo } = await this.records.require(principal, access, projectId);
    const { invitationId, hindiInvitationId, othersRead } = await this.reminders.find(projectId);
    const isOn = invitationId !== null;
    return {
      invitation: await this.chosen(projectId, invitationId),
      hindiInvitation: await this.chosen(projectId, hindiInvitationId),
      othersRead,
      policy: await this.days.policy(),
      next: isOn ? soonest(await this.days.of(projectId, this.from(dateTo))) : null,
    };
  }

  /** Switches the reminders on with words the family said yes to, changes which go, or switches them off. */
  async write(
    principal: Principal,
    access: Access,
    projectId: string,
    next: GuestRemindersRequest,
  ): Promise<GuestReminders> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      const stored = await this.reminders.find(projectId, tx);
      const changes = changesOf<GuestRemindersRequest>(stored, next);
      if (!isChanged(changes)) return;
      await this.assertCanGo(projectId, next, dateTo, tx);
      const entityId = await this.reminders.write(projectId, next, staffId(principal), tx);
      const of = { entityType: "wedding_guest_settings", entityId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after: { reminders: next } }, tx);
    });
    return this.get(principal, access, projectId);
  }

  private async assertCanGo(
    projectId: string,
    { invitationId, hindiInvitationId, othersRead }: GuestRemindersRequest,
    weddingEnds: Date,
    tx: Tx,
  ): Promise<void> {
    if (invitationId === null) return;
    await this.plans.assertSendable("reminder", { projectId, weddingEnds, tx });
    for (const [path, id] of Object.entries({ invitationId, hindiInvitationId })) {
      if (id === null) continue;
      const { invitation, version } = await this.plans.agreed(projectId, id, tx);
      if (invitation.invitationType !== "reminder") {
        throw errors.validation([{ path, message: NOT_A_REMINDER }]);
      }
      if (version.messageText === null && othersRead === null) {
        throw errors.validation([{ path: "othersRead", message: WHOSE_WORDS }]);
      }
    }
  }

  private async chosen(
    projectId: string,
    id: string | null,
  ): Promise<GuestReminders["invitation"]> {
    const found = id === null ? null : await this.invitations.find({ id, projectId });
    return found && { id: found.id, title: found.title, isAgreed: isAgreed(found) };
  }

  /** Reminders go once a day at nine: past it, the next that can go is tomorrow's. */
  private from(weddingEnds: Date) {
    const now = this.clock.now();
    const today = indiaDay(now);
    const isGone = now >= new Date(`${today}T0${GUEST_MESSAGE_HOURS.from}:00:00+05:30`);
    return { from: isGone ? addDays(today, 1) : today, weddingEnds };
  }
}

/** The first day on which any is due, and how many are then. */
function soonest(due: readonly HomeDue[]): GuestReminders["next"] {
  const on = due.reduce<string | null>(
    (first, each) => (first === null || each.on < first ? each.on : first),
    null,
  );
  return on === null ? null : { on, homes: due.filter((each) => each.on === on).length };
}
