import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay } from "@ampm/core";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldGuest,
} from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { GuestCallOutcome, Prisma } from "../../../generated/prisma/client.js";

const CAME_OF_IT: Readonly<Record<GuestCallOutcome, string>> = {
  answered: "Somebody answered",
  no_answer: "Nobody answered",
  call_back: "We were asked to call again",
  wrong_number: "Wrong number",
};

/** The calls to a guest's household (D-394): `guest_calls`. What was noted goes with the household. */
@Injectable()
export class GuestCallsRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, householdId }: HeldGuest): Promise<Held> {
    const rows = await this.prisma.guestCall.findMany({
      where: { projectId, familyGroupId: householdId, deletedAt: null },
      orderBy: { calledAt: "asc" },
      select: { outcome: true, calledAt: true, note: true },
    });
    const facts = rows.map(({ outcome, calledAt }) => ({
      label: `We called on ${formatDay(indiaDay(calledAt))}`,
      value: CAME_OF_IT[outcome],
    }));
    const hasNotes = rows.some(({ note }) => note !== null);
    return {
      parts: [{ title: "Calls to your household", facts }],
      ...(hasNotes && { apart: ["what our team noted of our calls"] }),
    };
  }

  async erase(
    { projectId, emptied, by }: GuestErasure,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.guestCall.updateMany({
      where: { projectId, familyGroupId: { in: [...emptied] }, note: { not: null } },
      data: { note: null, updatedBy: by },
    });
  }
}
