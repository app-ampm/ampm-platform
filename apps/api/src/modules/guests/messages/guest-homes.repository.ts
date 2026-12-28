import { Injectable } from "@nestjs/common";
import { GUEST_MESSAGE_TIMES_A_DAY, type GuestBatchWho } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { STANDING } from "../guest-reach.js";

type Tx = Prisma.TransactionClient;

const HOME = {
  id: true,
  name: true,
  side: true,
  language: true,
  whatsappOptInAt: true,
  guests: {
    where: { deletedAt: null },
    // The main contact first, then the order in which they were put on the list.
    orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
    select: {
      id: true,
      ageBand: true,
      email: true,
      phone: true,
      whatsappNumber: true,
      attendance: {
        where: { isInvited: true, deletedAt: null, weddingFunction: STANDING },
        select: { status: true },
      },
    },
  },
  _count: { select: { replies: { where: { channel: "web", deletedAt: null } } } },
} as const satisfies Prisma.FamilyGroupSelect;

/** A household as a message to it needs it: whom to write to, how, and what is left to answer. */
export type HomeRow = Prisma.FamilyGroupGetPayload<{ select: typeof HOME }>;

/** Whether anybody of the household is asked to anything. */
export const isAsked = ({ guests }: Pick<HomeRow, "guests">): boolean =>
  guests.some(({ attendance }) => attendance.length > 0);

/** Whether there is something left for the household to answer: nobody of it replied online, and a place is open. */
export const isUnanswered = ({ guests, _count }: Pick<HomeRow, "guests" | "_count">): boolean =>
  _count.replies === 0 &&
  guests.some(({ attendance }) => attendance.some(({ status }) => status === "no_response"));

/** Which of a wedding's households a message is for. */
export interface HomesAsked extends Pick<GuestBatchWho, "side" | "language"> {
  /** These alone; null for all of them. */
  readonly ids: readonly string[] | null;
}

/** The households of a wedding as those who are written to. The caller has shown that it reaches the wedding. */
@Injectable()
export class GuestHomesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those on the list with somebody in them, by name. */
  among(
    projectId: string,
    { side, language, ids }: HomesAsked,
    tx: Tx = this.prisma,
  ): Promise<HomeRow[]> {
    return tx.familyGroup.findMany({
      where: {
        projectId,
        deletedAt: null,
        guests: { some: { deletedAt: null } },
        ...(side && { side }),
        ...(language && { language }),
        ...(ids && { id: { in: [...ids] } }),
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: HOME,
    });
  }

  /** The households that have an invitation already, or have it on its way. */
  async having(invitationId: string, tx: Tx): Promise<ReadonlySet<string>> {
    const rows = await tx.invitationRecipient.findMany({
      where: {
        batch: { invitationId },
        status: { notIn: ["failed", "cancelled"] },
        deletedAt: null,
      },
      distinct: ["familyGroupId"],
      select: { familyGroupId: true },
    });
    return new Set(rows.map(({ familyGroupId }) => familyGroupId));
  }

  /** The households that had this invitation as often as anybody gets one since this time. */
  async havingOften(invitationId: string, since: Date, tx: Tx): Promise<ReadonlySet<string>> {
    const rows = await tx.invitationRecipient.groupBy({
      by: ["familyGroupId"],
      where: {
        batch: { invitationId },
        status: { notIn: ["failed", "cancelled"] },
        createdAt: { gte: since },
        deletedAt: null,
      },
      having: { familyGroupId: { _count: { gte: GUEST_MESSAGE_TIMES_A_DAY } } },
    });
    return new Set(rows.map(({ familyGroupId }) => familyGroupId));
  }
}
