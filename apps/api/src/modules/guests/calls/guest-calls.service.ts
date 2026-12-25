import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  type GuestCall,
  type GuestCallRequest,
  type GuestCalls,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { HouseholdRepliesRepository } from "../household-replies.repository.js";
import { HouseholdRepliesService } from "../household-replies.service.js";
import type { HouseholdRef } from "../households.service.js";
import { GuestMessageClock } from "../messages/guest-message-clock.js";
import { GuestCallsRepository } from "./guest-calls.repository.js";

/** Refuses a day that is over, or one after the wedding. */
function assertDay(callAgainOn: string | null, today: string, weddingEnds: Date): void {
  if (callAgainOn === null) return;
  const refuse = (message: string) => errors.validation([{ path: "callAgainOn", message }]);
  if (callAgainOn < today) throw refuse("Choose today or a day still to come");
  if (callAgainOn > isoDay(weddingEnds)) throw refuse("Choose a day before the wedding is over");
}

/**
 * The calls to a household (TW-53, D-375). What they said of who comes is kept with the call in one transaction, as the
 * reply told by phone that it is, so the same answer never has two places (AC-10.2).
 */
@Injectable()
export class GuestCallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly households: HouseholdRepliesRepository,
    private readonly replies: HouseholdRepliesService,
    private readonly calls: GuestCallsRepository,
    private readonly audit: GuestAudit,
    private readonly clock: GuestMessageClock,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    { projectId, householdId }: HouseholdRef,
  ): Promise<GuestCalls> {
    await this.records.require(principal, access, projectId);
    if (!(await this.households.isThere(projectId, householdId))) throw errors.notFound();
    return { items: await this.calls.list(projectId, householdId) };
  }

  async write(
    principal: Principal,
    access: Access,
    ref: HouseholdRef,
    { outcome, answers, note, callAgainOn }: GuestCallRequest,
  ): Promise<GuestCall> {
    const { projectId, householdId } = ref;
    await this.records.requireOpen(principal, access, projectId);
    const calledBy = staffId(principal);
    const calledAt = this.clock.now();
    return this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      if (!(await this.households.isThere(projectId, householdId, tx))) throw errors.notFound();
      assertDay(callAgainOn, indiaDay(calledAt), dateTo);
      const told = { channel: "phone", answers } as const;
      const rsvpResponseId =
        answers.length === 0 ? null : await this.replies.keep(ref, told, calledBy, tx);
      const of = { projectId, familyGroupId: householdId, outcome, note, callAgainOn };
      const call = await this.calls.create({ ...of, calledAt, calledBy, rsvpResponseId }, tx);
      const after = { householdId, outcome, callAgainOn, hasNote: note !== null };
      const event = { action: "create", entityType: "guest_call", entityId: call.id } as const;
      await this.audit.record({ ...event, projectId, after }, tx);
      return call;
    });
  }
}
