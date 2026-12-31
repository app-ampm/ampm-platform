import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import {
  CONTENT_KINDS,
  DOCUMENT_TYPE_RULES,
  documentTypeKinds,
  errors,
  IDENTITY_ERRORS,
  isAppError,
  type ContentKind,
  type DocumentLinkView,
  type DocumentType,
} from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import {
  infectedRefusal,
  loggableDetail,
  overCapRefusal,
  uploadRefusal,
} from "../../common/upload-refusal.js";
import type { DocumentVisibility, Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { AV_SCANNER, type AvScanner } from "../../storage/av-scanner.js";
import {
  IMAGE_PROCESSOR,
  type DocumentImageFormat,
  type ImageProcessor,
} from "../../storage/image.processor.js";
import {
  RESTRICTED_STORE,
  STORAGE_ADAPTER,
  type OpenedObject,
  type StorageAdapter,
} from "../../storage/storage.types.js";
import { inspectContent } from "./content/inspect-content.js";
import { downloadFileName } from "./document-content.js";
import {
  DocumentsRepository,
  type DocumentOwner,
  type DocumentRow,
} from "./documents.repository.js";

/** A minted link's lifetime (security.md: 15 minutes). */
const LINK_TTL_MS = 15 * 60 * 1000;

/**
 * Downloads one link allows. Above 1 because a browser's built-in PDF viewer re-fetches the file for
 * its own download and print buttons; the 15-minute expiry still bounds the link.
 */
const LINK_MAX_DOWNLOADS = 5;

/** How long a link lasts and how often it opens, where an owner wants less than a document's own. */
export interface LinkLimits {
  readonly ttlMs: number;
  readonly maxDownloads: number;
}

const LINK_LIMITS: LinkLimits = { ttlMs: LINK_TTL_MS, maxDownloads: LINK_MAX_DOWNLOADS };

/** The image kinds a document keeps re-encoded, each in the format it came in (D-187 §3). */
const IMAGE_FORMATS: Readonly<Partial<Record<ContentKind, DocumentImageFormat>>> = {
  jpeg: "jpeg",
  png: "png",
};

export interface StoreDocumentInput {
  readonly owner: DocumentOwner;
  readonly accountId: string | null;
  readonly projectId: string | null;
  readonly documentType: DocumentType;
  readonly title: string;
  readonly bytes: Buffer;
  /** The document this one replaces on the same owner, if any; it gets the next version number. */
  readonly previousVersionId: string | null;
  /** Whether the family may open it from the start: a file of its own. The team keeps any other to itself. */
  readonly visibility?: DocumentVisibility | undefined;
  /**
   * The hotel form's file this document keeps, when a hotel person sent it (D-197 §1): the document then
   * has no uploader, and the store is called with a null actor.
   */
  readonly intakeFileId?: string | undefined;
  /**
   * Where to keep the bytes, when the caller planned it before (the hotel form records the key first, so
   * its sweep can remove bytes a cut-off store left behind); a new key under the owner otherwise.
   */
  readonly storageKey?: string | undefined;
}

/**
 * A document has an uploader, or is the hotel form's file it keeps (D-197 §1), or is a guest's own identity document,
 * whose record says who sent it (D-392).
 */
function requireUploader(input: StoreDocumentInput, actorId: string | null): void {
  const isFromOutside = input.intakeFileId !== undefined || input.documentType === "identity";
  if (actorId === null && !isFromOutside) {
    throw errors.internal("A document needs an uploader or the hotel form's file it keeps");
  }
}

/** What was kept of a stored document: its kind, by its bytes, and the SHA-256 of the bytes kept. */
export interface KeptContent {
  readonly kind: ContentKind;
  readonly checksum: string;
  readonly sizeBytes: number;
}

/** The file a link serves, opened, with the content type and a PII-free file name for the download. */
export interface DocumentBlob {
  readonly content: OpenedObject;
  readonly mimeType: string;
  readonly fileName: string;
}

const sha256 = (value: string | Buffer): string => createHash("sha256").update(value).digest("hex");

/** What `store` runs in its transaction once the row is written: the caller's own rows for the document. */
export type AttachDocument = (
  document: DocumentRow,
  tx: Prisma.TransactionClient,
  kept: KeptContent,
) => Promise<void>;

/**
 * Module N documents (data-model §16, D-132): store a file for an owning record and serve it only
 * through a minted, expiring access link. The caller (the owning module's service) has already checked
 * the principal may act on the owner; this service scopes every read by that owner, so a document is
 * reached only through its record (security.md). Storing validates fully before anything is kept, in
 * this order (D-187 §2 and §3): the content checks decide the file's kind, which the document type must
 * take; the kind's cap for the type; an antivirus scan. A file that fails is refused outright, since a
 * document has no quarantine state. An image is then re-encoded without its metadata through the shared
 * image queue, and those are the bytes kept, sized and checksummed, under the detected kind's type. The
 * bytes are written first, then the row, its audit and the caller's attach step commit in one
 * transaction; if that fails the bytes are removed again. A guest's identity document goes through all of it and is
 * kept in the restricted store instead (`storeOf`, D-392).
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly repo: DocumentsRepository,
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(AV_SCANNER) private readonly scanner: AvScanner,
    @Inject(IMAGE_PROCESSOR) private readonly images: ImageProcessor,
    private readonly logger: AppLogger,
    @Inject(RESTRICTED_STORE) private readonly restricted: StorageAdapter | null,
  ) {}

  async store(
    input: StoreDocumentInput,
    actorId: string | null,
    attach: AttachDocument,
  ): Promise<DocumentRow> {
    requireUploader(input, actorId);
    const storage = this.storeOf(input.documentType);
    const kind = await this.validate(input);
    const bytes = await this.keptBytes(input.bytes, kind);
    const previous = await this.previousVersion(input);
    const mimeType = CONTENT_KINDS[kind].mimeType;
    const storageKey = input.storageKey ?? documentStorageKey(input.owner);
    const checksum = sha256(bytes);
    const data = {
      owner: input.owner,
      accountId: input.accountId,
      projectId: input.projectId,
      title: input.title,
      documentType: input.documentType,
      ...{ storageKey, mimeType, sizeBytes: bytes.length, checksum },
      versionNumber: previous ? previous.versionNumber + 1 : 1,
      previousVersionId: previous?.id ?? null,
      intakeFileId: input.intakeFileId ?? null,
      visibility: input.visibility ?? "internal",
    };
    await storage.putObject(storageKey, bytes, mimeType);
    try {
      return await this.repo.transaction(async (tx) => {
        const row = await this.repo.create(data, actorId, tx);
        await this.auditCreate(row, tx);
        await attach(row, tx, { kind, checksum, sizeBytes: bytes.length });
        return row;
      });
    } catch (error) {
      // Nothing committed, so keep no bytes: an orphan object would outlive every record that names it.
      await storage.deleteObject(storageKey);
      throw error;
    }
  }

  /**
   * Keeps a file AMPM made for this owner, one of its type at a time: the last one again when its bytes are the
   * same, and otherwise the next version of it.
   *
   * @example
   * const { id } = await documents.keepLatest({ owner, documentType: "budget_statement", … }, actorId);
   */
  async keepLatest(
    input: Omit<StoreDocumentInput, "previousVersionId">,
    actorId: string,
  ): Promise<Pick<DocumentRow, "id">> {
    const owner = { ...input.owner, documentTypes: [input.documentType] };
    const latest = await this.repo.latestOf(owner);
    if (latest?.checksum === sha256(input.bytes)) return latest;
    const next = { ...input, previousVersionId: latest?.id ?? null };
    return this.store(next, actorId, () => Promise.resolve());
  }

  /**
   * Whether this is a live document of this owner, for a record that names one by its id.
   *
   * @example
   * if (!(await documents.belongs(id, { ownerType: "approval", ownerId }))) throw errors.notFound();
   */
  async belongs(id: string, owner: DocumentOwner): Promise<boolean> {
    return (await this.repo.findOwned(id, owner)) !== null;
  }

  /**
   * Mint a 15-minute link, or a shorter one, to a document of this owner: its `document_access_links` row and the audit of
   * who opened access to which document commit together (security.md: a minted access is recorded).
   */
  async mintLink(
    id: string,
    owner: DocumentOwner,
    actorId: string,
    { ttlMs, maxDownloads }: LinkLimits = LINK_LIMITS,
  ): Promise<DocumentLinkView> {
    const document = await this.repo.findOwned(id, owner);
    if (!document) throw errors.notFound();
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + ttlMs);
    const link = await this.repo.transaction(async (tx) => {
      const row = await this.repo.createLink(
        {
          documentId: document.id,
          tokenHash: sha256(token),
          expiresAt,
          maxDownloads,
        },
        actorId,
        tx,
      );
      await this.audit.record(
        {
          action: "create",
          entityType: "document_access_link",
          entityId: row.id,
          before: {},
          after: {
            documentId: document.id,
            expiresAt: expiresAt.toISOString(),
            maxDownloads,
          },
          maskImages: false,
        },
        tx,
      );
      return row;
    });
    return { url: `/documents/links/${link.id}/${token}`, expiresAt: expiresAt.toISOString() };
  }

  /** The bytes behind a link, counting the download; any failed check is the same 404 as absence. */
  async open(linkId: string, token: string): Promise<DocumentBlob> {
    const link = await this.repo.findLink(linkId);
    if (!link || !sameHash(link.tokenHash, sha256(token))) throw errors.notFound();
    if (!(await this.repo.consumeLink(linkId, new Date()))) throw errors.notFound();
    const blob = await this.repo.blobOf(link.documentId);
    if (!blob) throw errors.notFound();
    return {
      content: await this.storeOf(blob.documentType).openObject(blob.storageKey),
      mimeType: blob.mimeType,
      fileName: downloadFileName(blob.documentType, blob.versionNumber, blob.mimeType),
    };
  }

  /** Where a document of this type is kept: a guest's identity document in the restricted store, or nowhere (D-392). */
  private storeOf(documentType: DocumentType): StorageAdapter {
    if (documentType !== "identity") return this.storage;
    if (!this.restricted) throw errors.unavailable(IDENTITY_ERRORS.noStore);
    return this.restricted;
  }

  /** The document a replacement follows, on the same owner; null for a first version. */
  private async previousVersion(input: StoreDocumentInput): Promise<DocumentRow | null> {
    if (!input.previousVersionId) return null;
    return this.repo.findOwned(input.previousVersionId, input.owner);
  }

  /**
   * The bytes a document keeps (D-187 §3): an image re-encoded through the shared image queue, upright,
   * stripped of its metadata and never downscaled; anything else as uploaded. A refusal of the image
   * itself (over the pixel limit) keeps its wording; bytes that will not decode are refused.
   */
  private async keptBytes(uploaded: Buffer, kind: ContentKind): Promise<Buffer> {
    const format = IMAGE_FORMATS[kind];
    if (!format) return uploaded;
    try {
      return await this.images.reencode(uploaded, format);
    } catch (error) {
      if (isAppError(error)) throw error;
      throw uploadRefusal("image_undecodable");
    }
  }

  /**
   * The checks, then the kind's cap, then the scan, all before any stored state changes; the kind the
   * file is kept as. Each refusal says why on the file field.
   */
  private async validate(input: StoreDocumentInput): Promise<ContentKind> {
    const kind = await this.kindOf(input);
    const cap = DOCUMENT_TYPE_RULES[input.documentType][kind];
    if (cap === undefined) throw uploadRefusal("type_not_accepted");
    if (input.bytes.length > cap) throw overCapRefusal(cap);
    if ((await this.scanner.scan(input.bytes)) !== "clean") throw infectedRefusal();
    return kind;
  }

  /** The kind the content checks find, among those the document type takes; a refusal is logged. */
  private async kindOf(input: StoreDocumentInput): Promise<ContentKind> {
    const accepted = new Set(documentTypeKinds(input.documentType));
    const result = await inspectContent(input.bytes, accepted);
    if (result.ok) return result.kind;
    this.logger.info("upload.refused", {
      reason: result.reason,
      detail: loggableDetail(result.detail),
      documentType: input.documentType,
      ownerType: input.owner.ownerType,
      sizeBytes: input.bytes.length,
    });
    throw uploadRefusal(result.reason);
  }

  private async auditCreate(row: DocumentRow, tx: Prisma.TransactionClient): Promise<void> {
    await this.audit.record(
      {
        action: "create",
        entityType: "document",
        entityId: row.id,
        before: {},
        after: {
          ownerType: row.ownerType,
          ownerId: row.ownerId,
          documentType: row.documentType,
          mimeType: row.mimeType,
          sizeBytes: row.sizeBytes,
          versionNumber: row.versionNumber,
          previousVersionId: row.previousVersionId,
          visibility: row.visibility,
        },
        maskImages: false,
      },
      tx,
    );
  }
}

/**
 * A new place to keep an owner's document: under its owner, by a random name.
 *
 * @example
 * documentStorageKey({ ownerType: "hotel_info_request", ownerId }); // "documents/hotel_info_request/…/…"
 */
export function documentStorageKey(owner: DocumentOwner): string {
  return `documents/${owner.ownerType}/${owner.ownerId}/${randomUUID()}`;
}

/** Constant-time comparison of two hex hashes (equal length by construction). */
function sameHash(stored: string, given: string): boolean {
  const a = Buffer.from(stored);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
