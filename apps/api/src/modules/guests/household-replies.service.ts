import { Injectable } from "@nestjs/common";
import {
  errors,
  guestAnswer,
  type Household,
  type HouseholdReplies,
  type HouseholdReplyRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { answersToChange, peopleOf, withoutPlace } from "./household-replies.js";
import { HouseholdRepliesRepository } from "./household-replies.repository.js";
import { Households, type HouseholdRef } from "./households.service.js";

const NOT_ASKED = "Somebody here is no longer asked to this function. Look at the household again.";

const keptReply = z.object({ answers: z.array(guestAnswer) });

/**
 * What a household told the team, on the phone or in a message (TW-51, AC-10.2, D-359). It changes the answers that
 * stand and keeps the reply as it was told, in one transaction. Nothing is counted here: the numbers are counted from
 * the answers whenever somebody asks.
 */
@Injectable()
export class HouseholdRepliesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly households: Households,
    private readonly replies: HouseholdRepliesRepository,
    private readonly audit: GuestAudit,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    { projectId, householdId }: HouseholdRef,
  ): Promise<HouseholdReplies> {
    await this.records.require(principal, access, projectId);
    if (!(await this.replies.isThere(projectId, householdId))) throw errors.notFound();
    const rows = await this.replies.list(projectId, householdId);
    return {
      items: rows.map(({ id, channel, submittedAt, capturedBy, payload }) => ({
        id,
        channel,
        submittedAt: submittedAt.toISOString(),
        writtenBy: capturedBy?.name ?? null,
        ...peopleOf(keptReply.parse(payload).answers),
      })),
    };
  }

  async write(
    principal: Principal,
    access: Access,
    ref: HouseholdRef,
    request: HouseholdReplyRequest,
  ): Promise<Household> {
    await this.records.requireOpen(principal, access, ref.projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(ref.projectId, tx);
      await this.keep(ref, request, staffId(principal), tx);
    });
    return this.households.read(principal, ref);
  }

  /**
   * Writes a reply down in a transaction that holds the wedding, for a change that has one in it (a call). Answers the
   * reply's id.
   *
   * @example
   * const replyId = await replies.keep(ref, { channel: "phone", answers }, userId, tx);
   */
  async keep(
    { projectId, householdId }: HouseholdRef,
    { channel, answers }: HouseholdReplyRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    if (!(await this.replies.isThere(projectId, householdId, tx))) throw errors.notFound();
    const places = await this.replies.places(projectId, householdId, tx);
    const faults = withoutPlace(answers, places);
    if (faults.length > 0) {
      const message = NOT_ASKED;
      throw errors.validation(faults.map((at) => ({ path: `answers.${at}`, message })));
    }
    const changes = answersToChange(answers, places);
    const submittedAt = new Date();
    await this.replies.answer(changes, { actorId, source: "ampm_call" }, submittedAt, tx);
    const of = { projectId, familyGroupId: householdId, channel, capturedByUserId: actorId };
    const replyId = await this.replies.keep({ ...of, submittedAt, payload: { answers } }, tx);
    const guestIds = [...new Set(changes.map(({ guestId }) => guestId))];
    const event = { action: "update", entityType: "family_group", entityId: householdId } as const;
    await this.audit.record({ ...event, projectId, after: { replyId, channel, guestIds } }, tx);
    return replyId;
  }
}
