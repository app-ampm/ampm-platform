import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { CommentEntityType, Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** The record a thread belongs to (polymorphic comments.entity_type/entity_id). */
export interface CommentSubject {
  readonly entityType: CommentEntityType;
  readonly entityId: string;
}

const COMMENT_SELECT = {
  id: true,
  body: true,
  isInternal: true,
  parentCommentId: true,
  annotationJson: true,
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
  /** The comment of the same thread it answers. */
  readonly parentCommentId?: string | null;
  /** Where on the record it points, as the owning module writes it: a place in a design's picture (D-337). */
  readonly annotation?: Prisma.InputJsonObject | null;
}

/** Who wrote a comment, and what it answers: enough to tell what still waits for a reply. */
const LINE_SELECT = {
  id: true,
  entityId: true,
  parentCommentId: true,
  author: { select: { userType: true } },
} as const satisfies Prisma.CommentSelect;

export type CommentLine = Prisma.CommentGetPayload<{ select: typeof LINE_SELECT }>;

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
      // An id says how old it is, so the page goes on after it, whether the comment still stands or not.
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    };
    const rows = await this.prisma.comment.findMany({
      where,
      orderBy: { id: "asc" },
      take: query.limit + 1,
      select: COMMENT_SELECT,
    });
    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    return { rows: pageRows, nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null };
  }

  /** One comment of what the client reads in a thread; null for any other, the team's own notes included. */
  find(subject: CommentSubject, id: string, tx: Tx): Promise<CommentRow | null> {
    const { entityType, entityId } = subject;
    return tx.comment.findFirst({
      where: { id, entityType, entityId, isInternal: false, deletedAt: null },
      select: COMMENT_SELECT,
    });
  }

  /** Who wrote what the client reads on each of these records, the oldest first. */
  async lines(
    entityType: CommentEntityType,
    entityIds: readonly string[],
  ): Promise<readonly CommentLine[]> {
    if (entityIds.length === 0) return [];
    return this.prisma.comment.findMany({
      where: { entityType, entityId: { in: [...entityIds] }, isInternal: false, deletedAt: null },
      orderBy: { id: "asc" },
      select: LINE_SELECT,
    });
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

  async create(input: CommentCreate, tx: Tx): Promise<CommentRow> {
    return tx.comment.create({
      data: {
        entityType: input.subject.entityType,
        entityId: input.subject.entityId,
        authorUserId: input.authorUserId,
        body: input.body,
        isInternal: input.isInternal,
        parentCommentId: input.parentCommentId ?? null,
        ...(input.annotation && { annotationJson: input.annotation }),
        createdBy: input.authorUserId,
        updatedBy: input.authorUserId,
      },
      select: COMMENT_SELECT,
    });
  }
}
