import { Injectable } from "@nestjs/common";
import {
  errors,
  linkStatus,
  type DocumentAccessLinkView,
  type DocumentAdminDetail,
  type DocumentAdminList,
  type DocumentAdminView,
  type DocumentsAdminQuery,
} from "@ampm/core";

import { AuditService } from "../../../policy/audit.service.js";
import {
  DocumentsAdminRepository,
  type AccessLinkRow,
  type DocumentAdminRow,
} from "./documents-admin.repository.js";

const NO_DOCUMENT = "No such document";
const NO_LINK = "No such access link";
const NOT_OPEN = "This link can no longer be opened, so there is nothing to revoke";

function documentView(row: DocumentAdminRow): DocumentAdminView {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function linkView(row: AccessLinkRow, now: Date): DocumentAccessLinkView {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    downloadCount: row.downloadCount,
    maxDownloads: row.maxDownloads,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    status: linkStatus(row, now),
  };
}

/**
 * TW-44 documents (D-238): every owner's files in one list for the Super Admin, reached through the
 * access-links permission that only the Super Admin reads (permission-matrix §5.14). Files open from
 * their own records as before; here the Super Admin sees each file's links and revokes one still open.
 */
@Injectable()
export class DocumentsAdminService {
  constructor(
    private readonly repo: DocumentsAdminRepository,
    private readonly audit: AuditService,
  ) {}

  async list(query: DocumentsAdminQuery): Promise<DocumentAdminList> {
    const { rows, nextCursor } = await this.repo.list(query, new Date());
    return { items: rows.map(documentView), nextCursor };
  }

  async detail(id: string): Promise<DocumentAdminDetail> {
    const now = new Date();
    const document = await this.repo.find(id, now);
    if (!document) throw errors.notFound(NO_DOCUMENT);
    const links = await this.repo.links(id);
    return { document: documentView(document), links: links.map((row) => linkView(row, now)) };
  }

  /** Revoke a link that can still be opened; the revoke and its audit commit together. */
  async revokeLink(
    documentId: string,
    linkId: string,
    actorId: string,
  ): Promise<DocumentAccessLinkView> {
    const now = new Date();
    const link = await this.repo.findLink(documentId, linkId);
    if (!link) throw errors.notFound(NO_LINK);
    if (linkStatus(link, now) !== "active") throw errors.conflict(NOT_OPEN);
    const revoked = await this.repo.transaction(async (tx) => {
      const row = await this.repo.revokeLink(linkId, actorId, now, tx);
      if (!row) throw errors.conflict(NOT_OPEN);
      await this.audit.record(
        {
          action: "update",
          entityType: "document_access_link",
          entityId: linkId,
          before: { documentId, revokedAt: null },
          after: { documentId, revokedAt: now.toISOString() },
          maskImages: false,
        },
        tx,
      );
      return row;
    });
    return linkView(revoked, now);
  }
}
