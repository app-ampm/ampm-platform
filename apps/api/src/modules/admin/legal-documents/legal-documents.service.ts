import { Injectable } from "@nestjs/common";
import {
  errors,
  isConsentedLegalKind,
  parseLegalBody,
  type LegalDocumentAdminList,
  type LegalDocumentAdminView,
  type LegalDocumentDraftRequest,
  type LegalDocumentKind,
  type LegalDocumentUpdateRequest,
  type PublicLegalDocument,
} from "@ampm/core";

import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { ConfigService } from "../config/config.service.js";
import { LegalDocumentsRepository, type LegalDocumentRow } from "./legal-documents.repository.js";

const ENTITY = "legal_document";
const HAS_DRAFT = "This text already has a draft: change that draft or publish it";
const VERSION_TAKEN = "This version is already used for this text";
const SAME_AS_ACCEPTED =
  "Choose a new version: everyone has already accepted this one, so they would not be asked again";
const NOT_A_DRAFT = "A published version cannot change: draft a new version instead";

function toAdminView(
  row: LegalDocumentRow,
  inForceIds: ReadonlySet<string>,
): LegalDocumentAdminView {
  return {
    id: row.id,
    kind: row.kind,
    version: row.version,
    body: row.body,
    status: row.status,
    inForce: inForceIds.has(row.id),
    createdByName: row.creator.name,
    publishedByName: row.publisher?.name ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The id of each kind's newest published version, from the repository's list (newest published first). */
function inForceIdsOf(rows: readonly LegalDocumentRow[]): Set<string> {
  const seen = new Map<LegalDocumentKind, string>();
  for (const row of rows) {
    if (row.status === "published" && !seen.has(row.kind)) seen.set(row.kind, row.id);
  }
  return new Set(seen.values());
}

function isUniqueClash(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * The legal texts (D-242): the Super Admin drafts a version of the privacy notice, the terms or the
 * refund page, changes it while it is a draft, and publishes it. Publishing a privacy or terms version
 * also sets configuration `legal.versions` in the same transaction, so everyone is asked to accept it
 * (D-231); that version must therefore differ from the one already accepted. The site reads the newest
 * published version of each kind. Every write is audited with its text.
 */
@Injectable()
export class LegalDocumentsService {
  constructor(
    private readonly repo: LegalDocumentsRepository,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<LegalDocumentAdminList> {
    const [rows, consentVersions] = await Promise.all([
      this.repo.list(),
      this.config.get("legal.versions"),
    ]);
    const inForce = inForceIdsOf(rows);
    return { items: rows.map((row) => toAdminView(row, inForce)), consentVersions };
  }

  /** The version of a kind in force, laid out for the site; 404 while none is published. */
  async publicDocument(kind: LegalDocumentKind): Promise<PublicLegalDocument> {
    const row = await this.repo.inForce(kind);
    if (!row?.publishedAt) throw errors.notFound("No published text");
    return {
      kind,
      version: row.version,
      publishedAt: row.publishedAt.toISOString(),
      blocks: parseLegalBody(row.body),
    };
  }

  async createDraft(
    body: LegalDocumentDraftRequest,
    actorId: string,
  ): Promise<LegalDocumentAdminView> {
    const clash = await this.repo.clash(body.kind, body.version);
    if (clash.hasDraft) throw errors.conflict(HAS_DRAFT);
    if (clash.versionTaken) throw errors.conflict(VERSION_TAKEN);
    await this.refuseAcceptedVersion(body.kind, body.version);
    const row = await this.write(async (tx) => {
      const created = await this.repo.create({ ...body, createdBy: actorId }, tx);
      await this.record(tx, "create", created.id, undefined, body);
      return created;
    });
    return this.view(row.id);
  }

  async updateDraft(id: string, body: LegalDocumentUpdateRequest): Promise<LegalDocumentAdminView> {
    const before = await this.draftOrRefuse(id);
    if ((await this.repo.clash(before.kind, body.version, id)).versionTaken) {
      throw errors.conflict(VERSION_TAKEN);
    }
    await this.refuseAcceptedVersion(before.kind, body.version);
    await this.write(async (tx) => {
      const changed = await this.repo.updateDraft(id, body, tx);
      if (changed.count === 0) throw errors.conflict(NOT_A_DRAFT);
      const was = { version: before.version, body: before.body };
      await this.record(tx, "update", id, was, body);
    });
    return this.view(id);
  }

  async publish(id: string, actorId: string): Promise<LegalDocumentAdminView> {
    const draft = await this.draftOrRefuse(id);
    await this.refuseAcceptedVersion(draft.kind, draft.version);
    const consented = isConsentedLegalKind(draft.kind);
    await this.write(async (tx) => {
      const published = await this.repo.publish(id, actorId, tx);
      if (published.count === 0) throw errors.conflict(NOT_A_DRAFT);
      if (isConsentedLegalKind(draft.kind)) {
        const current = await this.config.get("legal.versions");
        await this.config.setWithin(
          "legal.versions",
          { ...current, [draft.kind]: draft.version },
          tx,
        );
      }
      const after = { status: "published", kind: draft.kind, version: draft.version };
      await this.record(tx, "approve", id, { status: "draft" }, after);
    });
    if (consented) this.config.invalidate("legal.versions");
    return this.view(id);
  }

  private async draftOrRefuse(id: string): Promise<LegalDocumentRow> {
    const row = await this.repo.find(id);
    if (!row) throw errors.notFound("No such legal text");
    if (row.status !== "draft") throw errors.conflict(NOT_A_DRAFT);
    return row;
  }

  /** A privacy or terms version equal to the one everyone accepted would ask no one again. */
  private async refuseAcceptedVersion(kind: LegalDocumentKind, version: string): Promise<void> {
    if (!isConsentedLegalKind(kind)) return;
    const current = await this.config.get("legal.versions");
    if (current[kind] === version) throw errors.conflict(SAME_AS_ACCEPTED);
  }

  /** Runs a write in one transaction; a concurrent draft or version that won the race is a 409. */
  private async write<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(run);
    } catch (error) {
      if (isUniqueClash(error)) throw errors.conflict(VERSION_TAKEN);
      throw error;
    }
  }

  private record(
    tx: Prisma.TransactionClient,
    action: "create" | "update" | "approve",
    entityId: string,
    before: unknown,
    after: unknown,
  ): Promise<void> {
    return this.audit.record(
      { action, entityType: ENTITY, entityId, before, after, maskImages: false },
      tx,
    );
  }

  private async view(id: string): Promise<LegalDocumentAdminView> {
    const list = await this.list();
    const item = list.items.find((entry) => entry.id === id);
    if (!item) throw errors.notFound("No such legal text");
    return item;
  }
}
