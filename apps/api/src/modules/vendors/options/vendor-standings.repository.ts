import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/** A vendor of a wedding by its names, and none of its contacts, notes or prices. */
const STANDING_SELECT = {
  id: true,
  projectId: true,
  status: true,
  vendor: { select: { id: true, name: true } },
  category: { select: { name: true } },
  weddingFunction: { select: { name: true } },
} as const satisfies Prisma.VendorAssignmentSelect;

export type WeddingVendorRow = Prisma.VendorAssignmentGetPayload<{
  select: typeof STANDING_SELECT;
}>;

/**
 * The vendors of some weddings, for the report on them (TW-83, D-342). The caller has shown that it reaches those
 * weddings by the report's own right.
 */
@Injectable()
export class VendorStandingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those neither turned down nor cancelled, by what they do, and no more than `limit`. */
  on(projectIds: readonly string[], limit: number): Promise<WeddingVendorRow[]> {
    return this.prisma.vendorAssignment.findMany({
      where: {
        projectId: { in: [...projectIds] },
        status: { notIn: ["cancelled", "declined"] },
        deletedAt: null,
      },
      orderBy: [
        { project: { dateFrom: "asc" } },
        { projectId: "asc" },
        { category: { sortOrder: "asc" } },
        { category: { name: "asc" } },
        { vendor: { name: "asc" } },
        { id: "asc" },
      ],
      take: limit,
      select: STANDING_SELECT,
    });
  }
}
