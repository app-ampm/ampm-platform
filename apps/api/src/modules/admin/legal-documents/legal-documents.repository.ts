import { Injectable } from "@nestjs/common";
import type { LegalDocumentKind } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../db/prisma.service.js";

/** A version of a legal text with the names of who drafted and who published it. */
export interface LegalDocumentRow {
  readonly id: string;
  readonly kind: LegalDocumentKind;
  readonly version: string;
  readonly body: string;
  readonly status: "draft" | "published";
  readonly publishedAt: Date | null;
  readonly updatedAt: Date;
  readonly creator: { readonly name: string };
  readonly publisher: { readonly name: string } | null;
}

const SELECT = {
  id: true,
  kind: true,
  version: true,
  body: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
  creator: { select: { name: true } },
  publisher: { select: { name: true } },
} as const;

/** The newest published version of a kind comes first; drafts have no publication time. */
const NEWEST_PUBLISHED = [{ publishedAt: "desc" }, { id: "desc" }] as const;

/**
 * `legal_documents` (D-242): versions of the privacy notice, the terms and the refund page. A published
 * row never changes; only a draft is updated, and publishing is a draft's one status change.
 */
@Injectable()
export class LegalDocumentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every version, drafts first, then the published ones newest first. */
  list(): Promise<LegalDocumentRow[]> {
    return this.prisma.legalDocument.findMany({
      orderBy: [
        { status: "asc" },
        { publishedAt: { sort: "desc", nulls: "first" } },
        { id: "desc" },
      ],
      select: SELECT,
    });
  }

  find(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<LegalDocumentRow | null> {
    return client.legalDocument.findUnique({ where: { id }, select: SELECT });
  }

  /** The version of a kind in force: its newest published one. */
  inForce(
    kind: LegalDocumentKind,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<LegalDocumentRow | null> {
    return client.legalDocument.findFirst({
      where: { kind, status: "published" },
      orderBy: [...NEWEST_PUBLISHED],
      select: SELECT,
    });
  }

  /** Whether a kind already has a draft, or already uses this version (other than `exceptId`). */
  async clash(kind: LegalDocumentKind, version: string, exceptId?: string) {
    const others = { kind, ...(exceptId ? { id: { not: exceptId } } : {}) };
    const [draft, sameVersion] = await Promise.all([
      this.prisma.legalDocument.count({ where: { ...others, status: "draft" } }),
      this.prisma.legalDocument.count({ where: { ...others, version } }),
    ]);
    return { hasDraft: draft > 0, versionTaken: sameVersion > 0 };
  }

  create(
    data: { kind: LegalDocumentKind; version: string; body: string; createdBy: string },
    tx: Prisma.TransactionClient,
  ): Promise<LegalDocumentRow> {
    return tx.legalDocument.create({ data, select: SELECT });
  }

  /** Changes a draft; a row that is no longer a draft is left alone (count 0). */
  updateDraft(
    id: string,
    data: { version: string; body: string },
    tx: Prisma.TransactionClient,
  ): Promise<Prisma.BatchPayload> {
    return tx.legalDocument.updateMany({ where: { id, status: "draft" }, data });
  }

  /** Publishes a draft now; a row that is no longer a draft is left alone (count 0). */
  publish(
    id: string,
    publishedBy: string,
    tx: Prisma.TransactionClient,
  ): Promise<Prisma.BatchPayload> {
    return tx.legalDocument.updateMany({
      where: { id, status: "draft" },
      data: { status: "published", publishedBy, publishedAt: new Date() },
    });
  }
}
