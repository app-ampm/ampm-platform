import { Injectable } from "@nestjs/common";
import { WEDDING_VIEW_STATUSES, type ReportWeddings } from "@ampm/core";
import type { Scope } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { weddingsInScope } from "./weddings-in-scope.js";

const NAMED = { select: { id: true, name: true } } as const;
const DAYS = { id: true, name: true, dateFrom: true, dateTo: true } as const;

/** A wedding as a report names it: with whose it is, where it stands and who runs it. */
const REPORT_SELECT = {
  ...DAYS,
  code: true,
  status: true,
  datesTentative: true,
  closedAt: true,
  account: NAMED,
  projectLead: NAMED,
} as const satisfies Prisma.WeddingProjectSelect;

/** A wedding AMPM is working on now, by its name and its days. */
export type WeddingInHand = Prisma.WeddingProjectGetPayload<{ select: typeof DAYS }>;

export type ReportWeddingRow = Prisma.WeddingProjectGetPayload<{ select: typeof REPORT_SELECT }>;

/** One on the team's calendar: it is over once it is closed. */
export type WeddingOnCalendar = WeddingInHand & Pick<ReportWeddingRow, "status">;

/** Which weddings a report is about: one alone whatever its status, or those of a kind. */
export interface ReportAsk {
  readonly weddings: ReportWeddings;
  readonly projectId?: string | undefined;
}

const SOONEST = [
  { dateFrom: "asc" },
  { id: "asc" },
] as const satisfies Prisma.WeddingProjectOrderByWithRelationInput[];

/** Those of a kind; one asked for by its id is answered whether it is over or not. */
function asked({ weddings, projectId }: ReportAsk): Prisma.WeddingProjectWhereInput {
  if (projectId !== undefined) return { id: projectId };
  const over = [...WEDDING_VIEW_STATUSES.finished];
  if (weddings === "current") return { status: { notIn: over } };
  return weddings === "finished" ? { status: { in: over } } : {};
}

/** The weddings in somebody's reach, all of them at once, for what is said over every one (home, calendar, reports). */
@Injectable()
export class WeddingListsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those that are not over yet, by name, the soonest first. */
  openNames(principal: Principal, scope: Scope): Promise<{ id: string; name: string }[]> {
    return this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), { status: { not: "closed" } }] },
      orderBy: [...SOONEST],
      ...NAMED,
    });
  }

  /** Those that are neither on hold nor closed, with their days, the soonest first. */
  inHand(principal: Principal, scope: Scope): Promise<WeddingInHand[]> {
    return this.prisma.weddingProject.findMany({
      where: {
        AND: [weddingsInScope(principal, scope), { status: { notIn: ["on_hold", "closed"] } }],
      },
      orderBy: [...SOONEST],
      select: DAYS,
    });
  }

  /** Those that are not on hold, over or not, for the team's calendar (D-341). */
  onCalendar(principal: Principal, scope: Scope): Promise<WeddingOnCalendar[]> {
    return this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), { status: { not: "on_hold" } }] },
      orderBy: [...SOONEST],
      select: { ...DAYS, status: true },
    });
  }

  /** Real ones for a report, no more than `limit`, the soonest first and those that are over the latest first: the demo's sample wedding is nobody's work. */
  reported(
    principal: Principal,
    scope: Scope,
    ask: ReportAsk,
    limit: number,
  ): Promise<ReportWeddingRow[]> {
    return this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), { isDemo: false }, asked(ask)] },
      orderBy: ask.weddings === "finished" ? [{ dateFrom: "desc" }, { id: "desc" }] : [...SOONEST],
      take: limit,
      select: REPORT_SELECT,
    });
  }
}
