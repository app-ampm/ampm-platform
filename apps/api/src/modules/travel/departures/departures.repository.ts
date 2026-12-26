import { Injectable } from "@nestjs/common";
import type { DepartureOutcome } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { RINGABLE } from "../arrivals.repository.js";

type Tx = Prisma.TransactionClient;

const SAID = {
  guestId: true,
  outcome: true,
  notedAt: true,
  noter: { select: { name: true } },
} as const satisfies Prisma.GuestDepartureSelect;

export type SaidRow = Prisma.GuestDepartureGetPayload<{ select: typeof SAID }>;

const HOME = {
  id: true,
  guests: {
    where: { deletedAt: null },
    orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
    select: RINGABLE,
  },
} as const satisfies Prisma.FamilyGroupSelect;

export type RingableHome = Prisma.FamilyGroupGetPayload<{ select: typeof HOME }>;

/** Queries on `guest_departures`. The caller has shown that it reaches the wedding. */
@Injectable()
export class DeparturesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What was said of the guests of a wedding, or of some of them. */
  said(projectId: string, guestIds?: readonly string[], tx: Tx = this.prisma): Promise<SaidRow[]> {
    const these = guestIds && { guestId: { in: [...guestIds] } };
    return tx.guestDeparture.findMany({
      where: { projectId, deletedAt: null, ...these },
      select: SAID,
    });
  }

  /** The numbers of these households. */
  homes(projectId: string, ids: readonly string[]): Promise<RingableHome[]> {
    return this.prisma.familyGroup.findMany({
      where: { projectId, id: { in: [...ids] } },
      select: HOME,
    });
  }

  async add(
    projectId: string,
    guestIds: readonly string[],
    said: { readonly outcome: DepartureOutcome; readonly by: string; readonly at: Date },
    tx: Tx,
  ): Promise<void> {
    const { outcome, by: notedBy, at: notedAt } = said;
    const data = guestIds.map((guestId) => ({ projectId, guestId, outcome, notedBy, notedAt }));
    await tx.guestDeparture.createMany({ data });
  }

  /** Takes back what was said of these. */
  async remove(projectId: string, guestIds: readonly string[], by: string, tx: Tx): Promise<void> {
    await tx.guestDeparture.updateMany({
      where: { projectId, guestId: { in: [...guestIds] }, deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: by },
    });
  }
}
