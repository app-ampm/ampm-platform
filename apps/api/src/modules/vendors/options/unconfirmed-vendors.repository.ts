import { Injectable } from "@nestjs/common";
import type { Scope } from "@ampm/policy";

import { recordScope } from "../../../db/scoping.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { Principal } from "../../../policy/principal.types.js";

const STANDING_SELECT = {
  id: true,
  projectId: true,
  status: true,
  category: { select: { id: true, name: true } },
  weddingFunction: { select: { id: true, name: true, functionDate: true } },
  vendor: { select: { name: true } },
} as const satisfies Prisma.VendorAssignmentSelect;

export type StandingVendorRow = Prisma.VendorAssignmentGetPayload<{
  select: typeof STANDING_SELECT;
}>;

/** Where every vendor of several weddings stands, for telling which work nobody has signed for (D-340). */
@Injectable()
export class UnconfirmedVendorsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The vendors these weddings have not let go, for all of the wedding or for a function that goes ahead. */
  standing(
    principal: Principal,
    scope: Scope,
    projectIds: readonly string[],
  ): Promise<StandingVendorRow[]> {
    const { where } = recordScope(principal, scope);
    return this.prisma.vendorAssignment.findMany({
      where: {
        AND: [
          where,
          {
            projectId: { in: [...projectIds] },
            project: { deletedAt: null, isDemo: false },
            status: { notIn: ["cancelled", "declined"] },
            OR: [
              { functionId: null },
              { weddingFunction: { status: { not: "cancelled" }, deletedAt: null } },
            ],
          },
        ],
      },
      orderBy: [
        { category: { sortOrder: "asc" } },
        { category: { name: "asc" } },
        { vendor: { name: "asc" } },
        { id: "asc" },
      ],
      select: STANDING_SELECT,
    });
  }
}
