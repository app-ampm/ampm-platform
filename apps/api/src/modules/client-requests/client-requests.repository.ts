import { Injectable } from "@nestjs/common";
import type { ClientRequestCounts, ClientRequestListQuery, ClientRequestState } from "@ampm/core";
import type { RequestPeople } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import { NAMED_FUNCTION } from "../../db/wedding-functions.js";
import type { ClientRequestStatus, Prisma } from "../../generated/prisma/client.js";

const PERSON = { select: { id: true, name: true } } as const;

/** What AMPM still has to say something to. */
export const OPEN_REQUEST: ClientRequestStatus[] = [
  "submitted",
  "under_review",
  "clarification_requested",
];

/** The names come through the request's own relations (D-063), and nothing more of theirs. */
export const REQUEST_SELECT = {
  id: true,
  projectId: true,
  number: true,
  requestType: true,
  topic: true,
  functionId: true,
  title: true,
  description: true,
  requestedByUserId: true,
  requestedBy: PERSON,
  writtenBy: PERSON,
  chatMessage: { select: { id: true } },
  assignedUserId: true,
  assignee: PERSON,
  status: true,
  statusSince: true,
  outcome: true,
  respondedBy: PERSON,
  respondedAt: true,
  budgetLineId: true,
  costAmount: true,
  budgetLine: { select: { id: true, title: true, deletedAt: true } },
  createdAt: true,
  project: { select: { id: true, name: true, code: true } },
  weddingFunction: NAMED_FUNCTION,
} as const satisfies Prisma.ClientRequestSelect;

export type RequestRow = Prisma.ClientRequestGetPayload<{ select: typeof REQUEST_SELECT }>;

/** What is stored of a request as it is asked; `writtenByUserId` is who at AMPM wrote it down for them. */
export type NewRequest = Pick<
  Prisma.ClientRequestUncheckedCreateInput,
  | "projectId"
  | "requestType"
  | "topic"
  | "functionId"
  | "title"
  | "description"
  | "requestedByUserId"
  | "writtenByUserId"
>;

/** A change of where a request stands, of who has it, of what it is called and about, or of what it would cost. */
export type RequestPatch = Pick<
  Prisma.ClientRequestUncheckedUpdateInput,
  | "status"
  | "statusSince"
  | "assignedUserId"
  | "outcome"
  | "respondedByUserId"
  | "respondedAt"
  | "title"
  | "requestType"
  | "topic"
  | "functionId"
  | "budgetLineId"
  | "costAmount"
>;

/** What decides who reaches a stored request, and who moves it. */
export const peopleOf = (row: RequestRow): RequestPeople => ({
  projectId: row.projectId,
  isAboutHotel: row.topic === "hotel",
  kind: row.requestType,
  requesterId: row.requestedByUserId,
  assigneeId: row.assignedUserId,
});

/** Open: those that wait for the family first, then what is being checked, then what was just sent. */
function order(state: ClientRequestState): Prisma.ClientRequestOrderByWithRelationInput[] {
  const newest = [{ statusSince: "desc" }, { id: "desc" }] as const;
  return state === "open" ? [{ status: "desc" }, ...newest] : [...newest];
}

/**
 * Queries on `client_requests`. Every read takes the scope its service worked out for the caller, and every
 * change is made to a row its service has already locked.
 */
@Injectable()
export class ClientRequestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    scope: Prisma.ClientRequestWhereInput,
    { state, projectId, cursor, limit }: ClientRequestListQuery,
  ): Promise<{ rows: RequestRow[]; nextCursor: string | null }> {
    const found = await this.prisma.clientRequest.findMany({
      where: {
        AND: [
          scope,
          { status: state === "open" ? { in: OPEN_REQUEST } : { notIn: OPEN_REQUEST } },
          projectId ? { projectId } : {},
        ],
      },
      orderBy: order(state),
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: REQUEST_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** One request the caller's scope reaches; null is the 404 of one that is not there. */
  find(
    id: string,
    scope: Prisma.ClientRequestWhereInput,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<RequestRow | null> {
    return tx.clientRequest.findFirst({ where: { AND: [scope, { id }] }, select: REQUEST_SELECT });
  }

  /** Holds a request still until the transaction ends, so two changes of it follow one another. */
  async lock(id: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM client_requests WHERE id = ${id}::uuid FOR UPDATE`;
  }

  async counts(scope: Prisma.ClientRequestWhereInput): Promise<ClientRequestCounts> {
    const groups = await this.prisma.clientRequest.groupBy({
      by: ["status"],
      where: { AND: [scope, { status: { in: OPEN_REQUEST } }] },
      _count: { _all: true },
    });
    const waiting = groups.find(({ status }) => status === "clarification_requested");
    return {
      open: groups.reduce((sum, { _count }) => sum + _count._all, 0),
      needReply: waiting?._count._all ?? 0,
    };
  }

  /** Stores a new one under the wedding's next number. The caller holds the wedding, so no two get the same. */
  async create(data: NewRequest, tx: Prisma.TransactionClient): Promise<RequestRow> {
    const last = await tx.clientRequest.aggregate({
      where: { projectId: data.projectId },
      _max: { number: true },
    });
    return tx.clientRequest.create({
      data: {
        ...data,
        number: (last._max.number ?? 0) + 1,
        createdBy: data.writtenByUserId ?? data.requestedByUserId,
      },
      select: REQUEST_SELECT,
    });
  }

  update(
    id: string,
    patch: RequestPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    return tx.clientRequest.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: REQUEST_SELECT,
    });
  }
}
