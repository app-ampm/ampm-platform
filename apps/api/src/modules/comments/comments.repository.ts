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

  /** A thread's live comments, oldest first; `withInternal` false leaves the internal ones out. */
  async page(
    subject: CommentSubject,
    query: CommentPageQuery,
    withInternal: boolean,
  ): Promise<{ rows: CommentRow[]; nextCursor: string | null }> {
    const where: Prisma.CommentWhereInput = {
      AND: [
        { entityType: subject.entityType, entityId: subject.entityId, deletedAt: null },
        withInternal ? {} : { isInternal: false },
      ],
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

  /** Everyone who has written where the client reads, by id. */
  async authors(subject: CommentSubject): Promise<string[]> {
    const { entityType, entityId } = subject;
    const rows = await this.prisma.comment.findMany({
      where: { entityType, entityId, isInternal: false, deletedAt: null },
      distinct: ["authorUserId"],
      select: { authorUserId: true },
    });
    return rows.map(({ authorUserId }) => authorUserId);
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
