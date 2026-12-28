import { Injectable } from "@nestjs/common";
import {
  errors,
  GUEST_MESSAGE_TIMES_A_DAY,
  type GuestBatch,
  type GuestBatchCheck,
  type GuestBatchesQuery,
  type GuestBatchPage,
  type GuestBatchRequest,
  type GuestBatchRetried,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestBatchesRepository } from "./guest-batches.repository.js";
import { GuestBatchPlans, type BatchPlan } from "./guest-batch-plan.service.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { GuestMessageRuns } from "./guest-message-runs.service.js";
import { toBatch } from "./guest-messages.view.js";
import { GuestRecipientsRepository, type MessageStep } from "./guest-recipients.repository.js";

const ALL_HAVE_IT = "Everybody you chose has this already. Choose to send it again if they should.";
const HAD_IT_OFTEN = `They have had this ${GUEST_MESSAGE_TIMES_A_DAY} times in a day. Wait until tomorrow to send it again.`;
const NOBODY = "Nobody on the list is among those you chose";
const WAS_CANCELLED = "This one was called off. Send it anew.";
const WORDS_CHANGED = "The words have changed since. Send the new ones instead.";
const IS_DONE = "There is nothing left to call off";

/** A message that has gone nowhere yet, so that it may go again. */
const AGAIN: MessageStep = {
  status: "waiting",
  reason: null,
  handedAt: null,
  sentAt: null,
  sentBy: null,
  deliveredAt: null,
};

const of = (id: string, projectId: string) =>
  ({ entityType: "invitation_batch", entityId: id, projectId }) as const;

/** Refuses a batch that goes to nobody, or one in which some households would not know whose words are theirs. */
function assertGoes({ othersRead, again }: GuestBatchRequest, { check }: BatchPlan): void {
  if (check.homes === 0) {
    const haveIt = again ? HAD_IT_OFTEN : ALL_HAVE_IT;
    throw errors.conflict(check.haveItAlready > 0 ? haveIt : NOBODY);
  }
  if (check.needSide === 0 || othersRead !== null) return;
  const message = "Say whose words the households of both sides, or of neither, read";
  throw errors.validation([{ path: "othersRead", message }]);
}

/** A batch by its wedding: one named under another wedding is not there. */
export interface GuestBatchRef {
  readonly projectId: string;
  readonly batchId: string;
}

/** Sending an invitation the family said yes to, as the team sets it going (TW-41, permission-matrix §5.10, D-372). */
@Injectable()
export class GuestBatches {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly plans: GuestBatchPlans,
    private readonly batches: GuestBatchesRepository,
    private readonly recipients: GuestRecipientsRepository,
    private readonly runs: GuestMessageRuns,
    private readonly audit: GuestAudit,
    private readonly clock: GuestMessageClock,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    query: GuestBatchesQuery,
  ): Promise<GuestBatchPage> {
    await this.records.require(principal, access, projectId);
    const { rows, nextCursor } = await this.batches.list(projectId, query);
    const tallies = await this.batches.tally(rows.map(({ id }) => id));
    const now = this.clock.now();
    return { items: rows.map((row) => toBatch(row, tallies, now)), nextCursor };
  }

  async one(
    principal: Principal,
    access: Access,
    { projectId, batchId }: GuestBatchRef,
  ): Promise<GuestBatch> {
    await this.records.require(principal, access, projectId);
    return this.view(projectId, batchId);
  }

  /** What the request would do, before anybody is written to. */
  async check(
    principal: Principal,
    access: Access,
    projectId: string,
    request: GuestBatchRequest,
  ): Promise<GuestBatchCheck> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      return (await this.plans.of(request, { projectId, weddingEnds: dateTo, tx })).check;
    });
  }

  /** Sets a batch going, now or at its time. Sent twice, the second goes to nobody: they have it already. */
  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: GuestBatchRequest,
  ): Promise<GuestBatch> {
    await this.records.requireOpen(principal, access, projectId);
    const batchId = await this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      const plan = await this.plans.of(request, { projectId, weddingEnds: dateTo, tx });
      assertGoes(request, plan);
      const { invitationId, channel, side, language, unansweredOnly, othersRead } = request;
      const who = { side, language, unansweredOnly, othersRead };
      const id = await this.batches.create(
        {
          projectId,
          invitationId,
          invitationVersionId: plan.version.id,
          channel,
          ...who,
          sendAt: plan.sendAt,
          askedBy: staffId(principal),
          householdIds: plan.homes.map((home) => home.id),
        },
        tx,
      );
      const { homes, sendAt } = plan.check;
      const after = { invitationId, channel, ...who, homes, sendAt };
      await this.audit.record({ action: "create", ...of(id, projectId), after }, tx);
      return id;
    });
    await this.runs.wake(batchId);
    return this.view(projectId, batchId);
  }

  /** Calls off what has not gone yet. What the guests have, they have. */
  async cancel(
    principal: Principal,
    access: Access,
    { projectId, batchId }: GuestBatchRef,
  ): Promise<GuestBatch> {
    await this.records.require(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.lock(projectId, tx);
      const batch = await this.batches.find(projectId, batchId, tx);
      if (!batch) throw errors.notFound();
      if (batch.cancelledAt !== null) return;
      const step = { status: "cancelled", reason: "called_off" } as const;
      const homes = await this.recipients.move({ batchId }, ["waiting", "by_hand"], step, tx);
      // One in the mail server's queue stops at its gate, so it may be all that is left to call off.
      const onTheWay = await this.recipients.countAt(batchId, "sending", tx);
      if (homes + onTheWay === 0) throw errors.conflict(IS_DONE);
      await this.batches.cancel(batchId, staffId(principal), tx);
      const after = { status: "cancelled", homes };
      await this.audit.record({ action: "update", ...of(batchId, projectId), after }, tx);
    });
    return this.view(projectId, batchId);
  }

  /** Sends those that failed again, each the way its household is reached now. */
  async retry(
    principal: Principal,
    access: Access,
    { projectId, batchId }: GuestBatchRef,
  ): Promise<GuestBatchRetried> {
    await this.records.requireOpen(principal, access, projectId);
    const homes = await this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      const batch = await this.batches.find(projectId, batchId, tx);
      if (!batch) throw errors.notFound();
      if (batch.cancelledAt !== null) throw errors.conflict(WAS_CANCELLED);
      const { invitation, version } = batch;
      const agreed = await this.plans.agreed(projectId, invitation.id, tx);
      if (agreed.version.id !== version.id) throw errors.conflict(WORDS_CHANGED);
      await this.plans.assertSendable(invitation.invitationType, {
        projectId,
        weddingEnds: dateTo,
        tx,
      });
      const count = await this.recipients.move({ batchId }, ["failed"], AGAIN, tx);
      if (count === 0) return 0;
      const after = { status: "sent_again", homes: count };
      await this.audit.record({ action: "update", ...of(batchId, projectId), after }, tx);
      return count;
    });
    if (homes > 0) await this.runs.wake(batchId);
    return { homes };
  }

  private async view(projectId: string, batchId: string): Promise<GuestBatch> {
    const row = await this.batches.find(projectId, batchId);
    if (!row) throw errors.notFound();
    return toBatch(row, await this.batches.tally([batchId]), this.clock.now());
  }
}
