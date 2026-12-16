import { Injectable } from "@nestjs/common";
import type { HotelFormFileRegistration, HotelFormFileRejection } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { formNameOf, NAMED_PERSON_SELECT } from "./hotel-form-named-person.js";

/*
 * A request's files (D-197 §1): registered first, then kept, refused, removed or expired. Every read is
 * scoped by its request, so a file is reached only through its request's session (absence and another
 * request's file are the same 404). The planned `storage_key` is SECRET: it is selected only by the two
 * projections that write or sweep bytes, never by FILE_SELECT, so it cannot reach an answer. The uploader is
 * read back by name only, and not even that once they withdrew their privacy notice consent. Module C.
 */

const FILE_SELECT = {
  id: true,
  requestId: true,
  slot: true,
  rowId: true,
  originalName: true,
  declaredSizeBytes: true,
  declaredType: true,
  status: true,
  rejectionReason: true,
  detectedType: true,
  sizeBytes: true,
  sha256: true,
  replacesFileId: true,
  documentId: true,
  mediaId: true,
  caption: true,
  uploadedByPersonId: true,
  registeredUntil: true,
  contentStartedAt: true,
  storedAt: true,
  createdAt: true,
  uploadedBy: { select: NAMED_PERSON_SELECT },
} as const satisfies Prisma.HotelInfoRequestFileSelect;

type FileSelected = Prisma.HotelInfoRequestFileGetPayload<{ select: typeof FILE_SELECT }>;

/** A file as the form reads it; the uploader by name only (null once they withdrew every consent). */
export type FileRow = Omit<FileSelected, "uploadedBy"> & { readonly uploadedByName: string | null };

function toFileRow({ uploadedBy, ...row }: FileSelected): FileRow {
  return { ...row, uploadedByName: formNameOf(uploadedBy) };
}

/** A new registration: the page's declaration, who registered it, and until when it holds its place. */
export interface NewFile {
  readonly requestId: string;
  readonly registration: HotelFormFileRegistration;
  readonly personId: string;
  readonly registeredUntil: Date;
}

/** What the checks found, kept with a stored file. */
export interface StoredFindings {
  readonly detectedType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly kept: { readonly documentId: string } | { readonly mediaId: string };
}

/** A registered file that expired unsent, with the bytes a cut-off send may have left (SECRET). */
export interface ExpiredFile {
  readonly id: string;
  readonly storageKey: string | null;
}

/** How long a send's claim holds before another send of the same file may take it over. */
export const CONTENT_CLAIM_MS = 2 * 60_000;

@Injectable()
export class HotelFormFilesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A file of this request, or null: the request scope that makes access follow the session. */
  async find(
    id: string,
    requestId: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<FileRow | null> {
    const row = await tx.hotelInfoRequestFile.findFirst({
      where: { id, requestId, deletedAt: null },
      select: FILE_SELECT,
    });
    return row && toFileRow(row);
  }

  /** A file by id whatever its request (an id the page made may clash with another request's). */
  async exists(id: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await tx.hotelInfoRequestFile.count({ where: { id } })) > 0;
  }

  async create(file: NewFile, tx: Prisma.TransactionClient): Promise<FileRow> {
    const { registration } = file;
    const row = await tx.hotelInfoRequestFile.create({
      data: {
        id: registration.id,
        requestId: file.requestId,
        slot: registration.slot,
        rowId: registration.rowId,
        originalName: registration.name,
        declaredSizeBytes: registration.sizeBytes,
        declaredType: registration.type,
        replacesFileId: registration.replacesFileId,
        uploadedByPersonId: file.personId,
        registeredUntil: file.registeredUntil,
      },
      select: FILE_SELECT,
    });
    return toFileRow(row);
  }

  /**
   * Claims the one send of a registered file still holding its place, recording where its bytes will be
   * kept; false when it is not waiting, or another send holds a fresh claim.
   */
  async claimContent(
    id: string,
    requestId: string,
    storageKey: string,
    now: Date,
  ): Promise<boolean> {
    const stale = new Date(now.getTime() - CONTENT_CLAIM_MS);
    const claimed = await this.prisma.hotelInfoRequestFile.updateMany({
      where: {
        id,
        requestId,
        deletedAt: null,
        status: "registered",
        registeredUntil: { gt: now },
        OR: [{ contentStartedAt: null }, { contentStartedAt: { lt: stale } }],
      },
      data: { contentStartedAt: now, storageKey },
    });
    return claimed.count === 1;
  }

  /** Gives a send's claim back (a send that failed for a reason the page may retry). */
  async releaseContent(id: string): Promise<void> {
    await this.prisma.hotelInfoRequestFile.updateMany({
      where: { id, status: "registered" },
      data: { contentStartedAt: null },
    });
  }

  /** Keeps a claimed file with what its checks found; false when it is no longer registered. */
  async markStored(
    id: string,
    findings: StoredFindings,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const kept =
      "documentId" in findings.kept
        ? { documentId: findings.kept.documentId }
        : { mediaId: findings.kept.mediaId };
    const stored = await tx.hotelInfoRequestFile.updateMany({
      where: { id, status: "registered", deletedAt: null },
      data: {
        status: "stored",
        detectedType: findings.detectedType,
        sizeBytes: findings.sizeBytes,
        sha256: findings.sha256,
        ...kept,
        storedAt: now,
        contentStartedAt: null,
      },
    });
    return stored.count === 1;
  }

  /** Refuses a registered file, with why; its place is given back. */
  async markRejected(id: string, reason: HotelFormFileRejection): Promise<void> {
    await this.prisma.hotelInfoRequestFile.updateMany({
      where: { id, status: "registered" },
      data: { status: "rejected", rejectionReason: reason, contentStartedAt: null },
    });
  }

  /** Removes a kept file of this request (its bytes stay); false when it is not kept. */
  async markRemoved(
    id: string,
    requestId: string,
    personId: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const removed = await tx.hotelInfoRequestFile.updateMany({
      where: { id, requestId, status: "stored", deletedAt: null },
      data: { status: "removed", removedAt: now, removedByPersonId: personId },
    });
    return removed.count === 1;
  }

  /** A kept file's caption or row; false when it is not kept. */
  async updateKept(
    id: string,
    requestId: string,
    change: { readonly caption?: string | null; readonly rowId?: string },
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const updated = await tx.hotelInfoRequestFile.updateMany({
      where: { id, requestId, status: "stored", deletedAt: null },
      data: change,
    });
    return updated.count === 1;
  }

  /** The files the draft shows: registered and still holding their place, kept, or refused; oldest first. */
  async listForDraft(requestId: string, now: Date): Promise<FileRow[]> {
    const rows = await this.prisma.hotelInfoRequestFile.findMany({
      where: {
        requestId,
        deletedAt: null,
        OR: [
          { status: { in: ["stored", "rejected"] } },
          { status: "registered", registeredUntil: { gt: now } },
        ],
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: FILE_SELECT,
    });
    return rows.map(toFileRow);
  }

  /** The kept files of a request, by id: what a revision lists. */
  async listStored(requestId: string, tx: Prisma.TransactionClient): Promise<FileRow[]> {
    const rows = await tx.hotelInfoRequestFile.findMany({
      where: { requestId, status: "stored", deletedAt: null },
      orderBy: { id: "asc" },
      select: FILE_SELECT,
    });
    return rows.map(toFileRow);
  }

  /** The request's photos a merge filed on its hotel: each one's media and content hash. */
  async adoptedPhotos(
    requestId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ mediaId: string; sha256: string | null }[]> {
    const rows = await tx.hotelInfoRequestFile.findMany({
      where: { requestId, adoptedAt: { not: null }, mediaId: { not: null }, deletedAt: null },
      orderBy: { id: "asc" },
      select: { mediaId: true, sha256: true },
    });
    return rows.flatMap((row) => (row.mediaId === null ? [] : [{ ...row, mediaId: row.mediaId }]));
  }

  /** How many fact sheets the request keeps: what the fact sheet section's completeness reads. */
  countStoredFactSheets(
    requestId: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    return tx.hotelInfoRequestFile.count({
      where: { requestId, slot: "fact_sheet", status: "stored", deletedAt: null },
    });
  }

  /**
   * Marks every registered file past its place as expired, at most `batch` at a time, and answers them
   * with the keys a cut-off send may have written. A file a send still holds a fresh claim on is left
   * for the next run, so a slow send is never swept from under itself.
   */
  async expire(now: Date, batch: number): Promise<ExpiredFile[]> {
    const stale = new Date(now.getTime() - CONTENT_CLAIM_MS);
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.hotelInfoRequestFile.findMany({
        where: {
          status: "registered",
          registeredUntil: { lte: now },
          OR: [{ contentStartedAt: null }, { contentStartedAt: { lt: stale } }],
        },
        select: { id: true, storageKey: true },
        orderBy: { registeredUntil: "asc" },
        take: batch,
      });
      if (rows.length === 0) return [];
      await tx.hotelInfoRequestFile.updateMany({
        where: { id: { in: rows.map((row) => row.id) }, status: "registered" },
        data: { status: "expired", contentStartedAt: null },
      });
      return rows;
    });
  }

  /** Runs `work` in one transaction, so a change, its lock and its audit commit together. */
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }
}
