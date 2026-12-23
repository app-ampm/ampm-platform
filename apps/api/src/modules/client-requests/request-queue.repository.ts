import { Injectable } from "@nestjs/common";
import type { StaffClientRequestListQuery, StaffRequestView } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { ClientRequestStatus, Prisma } from "../../generated/prisma/client.js";
import { REQUEST_SELECT, type RequestRow } from "./client-requests.repository.js";

type Where = Prisma.ClientRequestWhereInput;

/** Nobody has it, or somebody has and AMPM still has to answer. */
const TO_ANSWER: ClientRequestStatus[] = ["submitted", "under_review"];
/** What AMPM is not finished with, a change it said yes to included until it is made. */
const OPEN_FOR_US: ClientRequestStatus[] = [...TO_ANSWER, "clarification_requested", "accepted"];

function viewWhere(view: StaffRequestView, userId: string): Where {
  switch (view) {
    case "to_answer":
      return { status: { in: TO_ANSWER } };
    case "yours":
      return { assignedUserId: userId, status: { in: OPEN_FOR_US } };
    case "with_family":
      return { status: "clarification_requested" };
    case "to_do":
      return { status: "accepted" };
    case "settled":
      return { status: { notIn: OPEN_FOR_US } };
  }
}

function matching(search: string | undefined): Where {
  if (search === undefined) return {};
  const contains = { contains: search, mode: "insensitive" } as const;
  return {
    OR: [{ title: contains }, { description: contains }, { project: { name: contains } }],
  };
}

/** What waits comes by where it stands, then the longest waiting first; what is settled, the latest first. */
const orderOf = (view: StaffRequestView): Prisma.ClientRequestOrderByWithRelationInput[] =>
  view === "settled"
    ? [{ statusSince: "desc" }, { id: "desc" }]
    : [{ status: "asc" }, { statusSince: "asc" }, { id: "asc" }];

/** How many requests of a scope stand in each status, and how many of those one person has. */
export interface QueueCounts {
  readonly byStatus: ReadonlyMap<ClientRequestStatus, number>;
  readonly theirs: ReadonlyMap<ClientRequestStatus, number>;
}

/** The team's queue over `client_requests`: every read takes the scope its service worked out for the caller. */
@Injectable()
export class RequestQueueRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    scope: Where,
    userId: string,
    { view, projectId, search, cursor, limit }: StaffClientRequestListQuery,
  ): Promise<{ rows: RequestRow[]; nextCursor: string | null }> {
    const inWedding = projectId === undefined ? {} : { projectId };
    const found = await this.prisma.clientRequest.findMany({
      where: { AND: [scope, viewWhere(view, userId), inWedding, matching(search)] },
      orderBy: orderOf(view),
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: REQUEST_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  async counts(scope: Where, userId: string, projectId?: string): Promise<QueueCounts> {
    const inWedding = projectId === undefined ? {} : { projectId };
    const count = async (which: Where): Promise<ReadonlyMap<ClientRequestStatus, number>> => {
      const groups = await this.prisma.clientRequest.groupBy({
        by: ["status"],
        where: { AND: [scope, inWedding, which] },
        _count: { _all: true },
      });
      return new Map(groups.map(({ status, _count }) => [status, _count._all]));
    };
    const [byStatus, theirs] = await Promise.all([count({}), count({ assignedUserId: userId })]);
    return { byStatus, theirs };
  }

  /** How many that nobody has yet are in this scope. */
  newOnes(scope: Where, projectId?: string): Promise<number> {
    const inWedding = projectId === undefined ? {} : { projectId };
    return this.prisma.clientRequest.count({
      where: { AND: [scope, inWedding, { status: "submitted" }] },
    });
  }

  /** Of these requests, those in the scope, the latest first. */
  named(scope: Where, ids: readonly string[]): Promise<RequestRow[]> {
    return this.prisma.clientRequest.findMany({
      where: { AND: [scope, { id: { in: [...ids] } }] },
      orderBy: { id: "desc" },
      select: REQUEST_SELECT,
    });
  }
}
