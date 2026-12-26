import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** Whom to ring of a home, as `whomToRing` chooses. */
export const RINGABLE = {
  ...{ id: true, firstName: true, lastName: true, ageBand: true },
  ...{ phone: true, whatsappNumber: true },
} as const satisfies Prisma.GuestSelect;

const ARRIVING = {
  id: true,
  travellers: {
    where: { deletedAt: null, guest: { deletedAt: null } },
    orderBy: [{ guest: { isGroupPrimary: "desc" } }, { guestId: "asc" }],
    select: { guest: { select: RINGABLE } },
  },
  household: {
    select: {
      guests: {
        where: { deletedAt: null },
        orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
        select: RINGABLE,
      },
    },
  },
} as const satisfies Prisma.TravelSegmentSelect;

export type ArrivingRow = Prisma.TravelSegmentGetPayload<{ select: typeof ARRIVING }>;

/** Who comes on one day, with their numbers. The caller has shown that it reaches the wedding. */
@Injectable()
export class ArrivalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  on(projectId: string, date: string): Promise<ArrivingRow[]> {
    const that = { travelDate: storedDay(date), direction: "arrival", status: "planned" } as const;
    return this.prisma.travelSegment.findMany({
      where: { projectId, deletedAt: null, ...that },
      orderBy: { id: "asc" },
      select: ARRIVING,
    });
  }
}
