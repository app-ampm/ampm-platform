import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { CommentEntityType, Prisma } from "../../generated/prisma/client.js";

/** The record a thread belongs to (polymorphic comments.entity_type/entity_id). */
export interface CommentSubject {
  readonly entityType: CommentEntityType;
  readonly entityId: string;
}

const COMMENT_SELECT = {
  id: true,
  body: true,
  isInternal: true,
  createdAt: true,
  author: { select: { id: true, name: true, userType: true } },
} as const satisfies Prisma.CommentSelect;

export type CommentRow = Prisma.CommentGetPayload<{ select: typeof COMMENT_SELECT }>;

/** One page of a thread, oldest first, by the time-ordered id. */
export interface CommentPageQuery {
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/** A comment to write: the author is a client or staff user; `isInternal` comments never reach a client. */
export interface CommentCreate {
  readonly subject: CommentSubject;
  readonly authorUserId: string;
  readonly body: string;
  readonly isInternal: boolean;
}

/**
 * Module I comments (data-model §11, D-228): the threads on a record. No business rules: the owning
 * module's service has already loaded the record in the caller's scope and decided the action, and passes
 * the record as the subject, so a thread is only ever reached through its record (security.md).
 */
@Injectable()
export class CommentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A thread's live comments, oldest first: what the client reads, or with `isInternal` the team's own notes. */
  async page(
    subject: CommentSubject,
    query: CommentPageQuery,
    isInternal: boolean,
  ): Promise<{ rows: CommentRow[]; nextCursor: string | null }> {
    const where: Prisma.CommentWhereInput = {
      entityType: subject.entityType,
      entityId: subject.entityId,
      isInternal,
      deletedAt: null,
    };
    const rows = await this.prisma.comment.findMany({
      where,
      orderBy: { id: "asc" },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: COMMENT_SELECT,
    });
    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    return { rows: pageRows, nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null };
  }

  /** Everyone who has written where the client reads, by id; or, with `isInternal`, among the team's own notes. */
  async authors(subject: CommentSubject, isInternal = false): Promise<string[]> {
    const { entityType, entityId } = subject;
    const rows = await this.prisma.comment.findMany({
      where: { entityType, entityId, isInternal, deletedAt: null },
      distinct: ["authorUserId"],
      select: { authorUserId: true },
    });
    return rows.map(({ authorUserId }) => authorUserId);
  }

  /** How many of the team's own notes each of these records has; one with none is left out. */
  async noteCounts(
    entityType: CommentEntityType,
    entityIds: readonly string[],
  ): Promise<ReadonlyMap<string, number>> {
    if (entityIds.length === 0) return new Map();
    const rows = await this.prisma.comment.groupBy({
      by: ["entityId"],
      where: { entityType, entityId: { in: [...entityIds] }, isInternal: true, deletedAt: null },
      _count: true,
    });
    return new Map(rows.map(({ entityId, _count }) => [entityId, _count]));
  }

  /** Which of these records has a thread the client reads whose last word is the client's. */
  async clientWroteLast(
    entityType: CommentEntityType,
    entityIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    if (entityIds.length === 0) return new Set();
    const rows = await this.prisma.comment.findMany({
      where: { entityType, entityId: { in: [...entityIds] }, isInternal: false, deletedAt: null },
      orderBy: [{ entityId: "asc" }, { id: "desc" }],
      distinct: ["entityId"],
      select: { entityId: true, author: { select: { userType: true } } },
    });
    return new Set(
      rows.filter(({ author }) => author.userType !== "staff").map(({ entityId }) => entityId),
    );
  }

  async create(input: CommentCreate, tx: Prisma.TransactionClient): Promise<CommentRow> {
    return tx.comment.create({
      data: {
        entityType: input.subject.entityType,
        entityId: input.subject.entityId,
        authorUserId: input.authorUserId,
        body: input.body,
        isInternal: input.isInternal,
        createdBy: input.authorUserId,
        updatedBy: input.authorUserId,
      },
      select: COMMENT_SELECT,
    });
  }
}
