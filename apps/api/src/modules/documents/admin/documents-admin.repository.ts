import { Injectable } from "@nestjs/common";
import type { DocumentAdminView, DocumentsAdminQuery, DocumentVisibility } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

/** One file as the list reads it: its latest live version, never the storage key (SECRET). */
export interface DocumentAdminRow {
  readonly id: string;
  readonly title: string;
  readonly documentType: DocumentAdminView["documentType"];
  readonly ownerType: string;
  readonly ownerId: string;
  readonly mimeType: string;
  readonly sizeBytes: number | null;
  readonly versionNumber: number;
  readonly visibility: DocumentVisibility;
  readonly createdAt: Date;
  readonly activeLinks: number;
}

const LINK_SELECT = {
  id: true,
  createdAt: true,
  expiresAt: true,
  downloadCount: true,
  maxDownloads: true,
  revokedAt: true,
} as const satisfies Prisma.DocumentAccessLinkSelect;

export type AccessLinkRow = Prisma.DocumentAccessLinkGetPayload<{ select: typeof LINK_SELECT }>;

/** How many of a file's links the detail shows, newest first. */
const LINK_LIMIT = 20;
const ALWAYS = Prisma.sql`TRUE`;
/**
 * Not a file of the wedding a demo prospect looks around, which no member of staff meets (D-316, D-344), and never a
 * guest's identity document: whoever may open one does it on that guest's own page, on the record (D-392).
 */
const LISTED = Prisma.sql`d.document_type::text <> 'identity' AND NOT EXISTS (
  SELECT 1 FROM wedding_projects p WHERE p.id = d.project_id AND p.is_demo)`;

function listFilters(query: DocumentsAdminQuery): Prisma.Sql {
  const parts = [
    query.ownerType ? Prisma.sql`d.owner_type = ${query.ownerType}` : ALWAYS,
    query.documentType ? Prisma.sql`d.document_type::text = ${query.documentType}` : ALWAYS,
    query.visibility ? Prisma.sql`d.visibility::text = ${query.visibility}` : ALWAYS,
    query.q ? Prisma.sql`d.title ILIKE ${`%${escapeLike(query.q)}%`}` : ALWAYS,
  ];
  return Prisma.join(parts, " AND ");
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (match) => `\\${match}`);
}

/**
 * How many of the file's links can still be opened at `now`. The time comes from the app, as the
 * download check's does, so both read the stored expiry the same way.
 */
function openLinks(now: Date): Prisma.Sql {
  return Prisma.sql`(SELECT count(*)::int FROM document_access_links l
    WHERE l.document_id = d.id AND l.deleted_at IS NULL AND l.revoked_at IS NULL
      AND l.expires_at > ${now} AND l.download_count < l.max_downloads)`;
}

/** Keyset paging on (created, id), newest first, from the cursor's own row. */
function afterCursor(cursor: string | undefined): Prisma.Sql {
  if (!cursor) return ALWAYS;
  return Prisma.sql`(d.created_at, d.id) < (SELECT c.created_at, c.id FROM documents c WHERE c.id = ${cursor}::uuid)`;
}

/**
 * Prisma access for the TW-44 documents list (D-238): every owner's live files, read-only but for
 * revoking a link. A replaced file stays live as an earlier version (D-187 §6), so the list keeps the
 * rows no live version follows.
 */
@Injectable()
export class DocumentsAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: DocumentsAdminQuery,
    now: Date,
  ): Promise<{ rows: DocumentAdminRow[]; nextCursor: string | null }> {
    const rows = await this.prisma.$queryRaw<DocumentAdminRow[]>`
      SELECT d.id, d.title, d.document_type::text AS "documentType", d.owner_type AS "ownerType",
        d.owner_id AS "ownerId", d.mime_type AS "mimeType", d.size_bytes AS "sizeBytes",
        d.version_number AS "versionNumber", d.visibility::text AS "visibility", d.created_at AS "createdAt",
        ${openLinks(now)} AS "activeLinks"
      FROM documents d
      WHERE d.deleted_at IS NULL AND ${LISTED}
        AND NOT EXISTS (SELECT 1 FROM documents n WHERE n.previous_version_id = d.id AND n.deleted_at IS NULL)
        AND ${listFilters(query)} AND ${afterCursor(query.cursor)}
      ORDER BY d.created_at DESC, d.id DESC
      LIMIT ${query.limit + 1}`;
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    return { rows: page, nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null };
  }

  /** A live file by id, in the list's shape; any version, so a link to an earlier one still resolves. */
  async find(id: string, now: Date): Promise<DocumentAdminRow | null> {
    const rows = await this.prisma.$queryRaw<DocumentAdminRow[]>`
      SELECT d.id, d.title, d.document_type::text AS "documentType", d.owner_type AS "ownerType",
        d.owner_id AS "ownerId", d.mime_type AS "mimeType", d.size_bytes AS "sizeBytes",
        d.version_number AS "versionNumber", d.visibility::text AS "visibility", d.created_at AS "createdAt",
        ${openLinks(now)} AS "activeLinks"
      FROM documents d WHERE d.id = ${id}::uuid AND d.deleted_at IS NULL AND ${LISTED}`;
    return rows[0] ?? null;
  }

  links(documentId: string): Promise<AccessLinkRow[]> {
    return this.prisma.documentAccessLink.findMany({
      where: { documentId, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LINK_LIMIT,
      select: LINK_SELECT,
    });
  }

  findLink(documentId: string, linkId: string): Promise<AccessLinkRow | null> {
    return this.prisma.documentAccessLink.findFirst({
      where: { id: linkId, documentId, deletedAt: null },
      select: LINK_SELECT,
    });
  }

  /**
   * Revoke a link still unrevoked, in the caller's transaction; null when another request revoked it
   * first. The download check reads `revoked_at`, so the next fetch is refused.
   */
  async revokeLink(
    linkId: string,
    actorId: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<AccessLinkRow | null> {
    const result = await tx.documentAccessLink.updateMany({
      where: { id: linkId, deletedAt: null, revokedAt: null },
      data: { revokedAt: now, updatedBy: actorId },
    });
    if (result.count !== 1) return null;
    return tx.documentAccessLink.findUniqueOrThrow({ where: { id: linkId }, select: LINK_SELECT });
  }

  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }
}
