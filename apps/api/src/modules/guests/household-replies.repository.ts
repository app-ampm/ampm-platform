import { Injectable } from "@nestjs/common";
import { attendanceStatus, type AttendanceStatus, type ReplyChannel } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { STANDING } from "./guest-reach.js";
import type { AnswerPlace, KeptReply } from "./household-replies.js";

type Tx = Prisma.TransactionClient;

/** One time a household answered, as it is kept. */
export interface ReplyRow {
  readonly id: string;
  readonly channel: ReplyChannel;
  readonly submittedAt: Date;
  readonly capturedBy: { readonly name: string } | null;
  readonly payload: Prisma.JsonValue;
}

/** Who wrote an answer: somebody of the team after a call, or the guest, who is no user. */
export interface AnsweredBy {
  readonly actorId: string | null;
  readonly source: "ampm_call" | "self_service";
}

export interface NewReply {
  readonly projectId: string;
  readonly familyGroupId: string;
  readonly channel: ReplyChannel;
  readonly submittedAt: Date;
  readonly capturedByUserId: string;
  readonly payload: KeptReply;
}

/** What a household answered: the answers that stand (`guest_function_attendance`), and each reply as it was told. */
@Injectable()
export class HouseholdRepliesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Whether the household is on the wedding's list. */
  async isThere(projectId: string, householdId: string, tx: Tx = this.prisma): Promise<boolean> {
    const where = { id: householdId, projectId, deletedAt: null };
    return (await tx.familyGroup.count({ where })) > 0;
  }

  /** Every place the household's people have at a function that still stands. */
  places(projectId: string, householdId: string, tx: Tx): Promise<AnswerPlace[]> {
    return tx.guestFunctionAttendance.findMany({
      where: {
        projectId,
        deletedAt: null,
        isInvited: true,
        guest: { familyGroupId: householdId, deletedAt: null },
        weddingFunction: STANDING,
      },
      select: { id: true, guestId: true, functionId: true, status: true },
    });
  }

  /** Writes the answers in the rows they have: a reply never makes a second one (AC-10.2). */
  async answer(
    changes: readonly AnswerPlace[],
    { actorId, source }: AnsweredBy,
    at: Date,
    tx: Tx,
  ): Promise<void> {
    for (const status of attendanceStatus.options) {
      const ids = changes.filter((change) => change.status === status).map(({ id }) => id);
      if (ids.length === 0) continue;
      await tx.guestFunctionAttendance.updateMany({
        where: { id: { in: ids } },
        data: { status, ...toldAt(status, source, at), updatedBy: actorId },
      });
    }
  }

  async keep({ payload, ...reply }: NewReply, tx: Tx): Promise<string> {
    const { answers } = payload;
    const data = {
      ...reply,
      payload: { answers: answers.map((answer) => ({ ...answer })) },
      createdBy: reply.capturedByUserId,
    };
    return (await tx.rsvpResponse.create({ data, select: { id: true } })).id;
  }

  /** Every time the household answered, the last first. */
  list(projectId: string, householdId: string): Promise<ReplyRow[]> {
    return this.prisma.rsvpResponse.findMany({
      where: { projectId, familyGroupId: householdId, deletedAt: null },
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        channel: true,
        submittedAt: true,
        capturedBy: { select: { name: true } },
        payload: true,
      },
    });
  }
}

/** An answer has its day and where it came from; one taken back has neither. */
const toldAt = (status: AttendanceStatus, responseSource: AnsweredBy["source"], at: Date) =>
  status === "no_response"
    ? { respondedAt: null, responseSource: null }
    : { respondedAt: at, responseSource };
