import { Injectable } from "@nestjs/common";
import type { Scope } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WEDDING_SUMMARY_SELECT, type WeddingSummaryRow } from "./wedding-projects.repository.js";
import { weddingsInScope } from "./weddings-in-scope.js";

/** The last day a wedding may start on, and the first it may end on, both as `2027-02-12`. */
export interface NearbyDays {
  readonly startsBy: string;
  readonly endsFrom: string;
}

/** The weddings around today that somebody is on the team of, for what a phone keeps (D-412). */
@Injectable()
export class WeddingsNearby {
  constructor(private readonly prisma: PrismaService) {}

  async ofTeam(
    principal: Principal,
    scope: Scope,
    { startsBy, endsFrom }: NearbyDays,
  ): Promise<WeddingSummaryRow[]> {
    if (principal.type === "system") return [];
    const own = principal.memberships.map(({ projectId }) => projectId);
    return this.prisma.weddingProject.findMany({
      where: {
        AND: [
          weddingsInScope(principal, scope),
          { id: { in: own } },
          { status: { not: "closed" }, archivedAt: null },
          { dateFrom: { lte: new Date(startsBy) }, dateTo: { gte: new Date(endsFrom) } },
        ],
      },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: WEDDING_SUMMARY_SELECT,
    });
  }
}
