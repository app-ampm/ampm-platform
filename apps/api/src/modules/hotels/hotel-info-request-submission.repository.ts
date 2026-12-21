import { Injectable } from "@nestjs/common";
import type { HotelReviewPhotoPermission } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { reviewPhotoPermission } from "./hotel-display-consent.js";
import {
  REMOVAL_REQUEST_EVENTS,
  type PersonWithRemovalRequest,
} from "./hotel-info-request-removal.js";

/*
 * The read side of a submitted request for the staff review (plan §4.6, Slice 8b): its latest revision's
 * answers, the live contributors, the submitter's answer to 7.5 on that revision, and the corrections.
 * HotelsModule-owned on purpose — HotelFormModule imports HotelsModule, so the staff reader cannot inject
 * the hotel-form repositories; these are plain reads of the request's own tables, scoped by the service.
 */

/** A live contributor, by name and designation, their mobile's check by SMS and any removal request. */
export interface SubmissionContributorRow extends PersonWithRemovalRequest {
  readonly id: string;
  readonly fullName: string;
  readonly designation: string;
  readonly phoneVerifiedAt: Date | null;
}

/** A correction message a contributor sent, and whether staff have handled it. */
export interface SubmissionCorrectionRow {
  readonly id: string;
  readonly message: string;
  readonly createdAt: Date;
  readonly handledAt: Date | null;
}

/** A file of the request as the review names it: its name, caption, sender, what keeps it, and when. */
export interface SubmissionFileRow {
  readonly id: string;
  readonly originalName: string;
  readonly documentId: string | null;
  readonly mediaId: string | null;
  readonly status: string;
  readonly storedAt: Date | null;
  /** When a merge filed it on the hotel, which owns it since; null while the request does. */
  readonly adoptedAt: Date | null;
  readonly uploadedBy: { readonly fullName: string };
}

/** What a link to one of the request's files needs: what keeps it, and whether a merge filed it. */
export type SubmissionFileLinkRow = Pick<SubmissionFileRow, "documentId" | "mediaId" | "adoptedAt">;

/** The submission's raw rows; the service shapes them into the view. */
export interface SubmissionData {
  readonly revision: number;
  readonly submittedAt: Date;
  /** The revision's `answers_hash`, which the merge's plan hash binds to (D-198). */
  readonly answersHash: string;
  /** The revision's `answers_json`; the service parses it through `hotelFormRevisionAnswers`. */
  readonly answers: unknown;
  /** The submitter's 7.5 on this revision, `withdrawn` once a Yes was taken back (plan §9.3). */
  readonly photoPermission: HotelReviewPhotoPermission;
  readonly contributors: SubmissionContributorRow[];
  readonly corrections: SubmissionCorrectionRow[];
  /** The revision's `files_json`; the service parses it through `hotelFormRevisionFiles`. */
  readonly revisionFiles: unknown;
  /** The request's files the revision lists, by id. */
  readonly files: SubmissionFileRow[];
}

/** The file ids a revision's `files_json` lists; nothing for a value that is not a list of files. */
function fileIdsOf(files: unknown): string[] {
  if (!Array.isArray(files)) return [];
  return files.flatMap((file: unknown) =>
    typeof file === "object" && file !== null && "id" in file && typeof file.id === "string"
      ? [file.id]
      : [],
  );
}

@Injectable()
export class HotelInfoRequestSubmissionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The request's submission as it stands; null before its first submit. */
  async read(requestId: string): Promise<SubmissionData | null> {
    const revision = await this.prisma.hotelInfoRequestRevision.findFirst({
      where: { requestId, deletedAt: null },
      orderBy: { revision: "desc" },
      select: {
        revision: true,
        answers: true,
        answersHash: true,
        submittedByPersonId: true,
        submittedAt: true,
        files: true,
      },
    });
    if (revision === null) return null;
    return {
      revision: revision.revision,
      submittedAt: revision.submittedAt,
      answersHash: revision.answersHash,
      answers: revision.answers,
      photoPermission: await this.photoPermissionOf(
        revision.submittedByPersonId,
        revision.answersHash,
      ),
      contributors: await this.contributorsOf(requestId),
      corrections: await this.correctionsOf(requestId),
      revisionFiles: revision.files,
      files: await this.filesOf(requestId, fileIdsOf(revision.files)),
    };
  }

  /** The request's files among `ids` (D-197 §3), kept or since removed. */
  private filesOf(requestId: string, ids: readonly string[]): Promise<SubmissionFileRow[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.prisma.hotelInfoRequestFile.findMany({
      where: {
        requestId,
        id: { in: [...ids] },
        status: { in: ["stored", "removed"] },
        deletedAt: null,
      },
      select: {
        id: true,
        originalName: true,
        documentId: true,
        mediaId: true,
        status: true,
        storedAt: true,
        adoptedAt: true,
        uploadedBy: { select: { fullName: true } },
      },
    });
  }

  /**
   * A request's file the review may open (D-197 §3): kept or since removed, with what keeps it; null for
   * one the request does not have, the same as absence.
   */
  findFile(requestId: string, fileId: string): Promise<SubmissionFileLinkRow | null> {
    return this.prisma.hotelInfoRequestFile.findFirst({
      where: { id: fileId, requestId, status: { in: ["stored", "removed"] }, deletedAt: null },
      select: { documentId: true, mediaId: true, adoptedAt: true },
    });
  }

  /** The request's live contributors, oldest first. */
  private contributorsOf(requestId: string): Promise<SubmissionContributorRow[]> {
    return this.prisma.hotelInfoRequestPerson.findMany({
      where: { requestId, removedAt: null, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        fullName: true,
        designation: true,
        phoneVerifiedAt: true,
        events: REMOVAL_REQUEST_EVENTS,
      },
    });
  }

  /** The submitter's 7.5 on this revision: their newest display consent bound to its hash. */
  private async photoPermissionOf(
    personId: string,
    revisionHash: string,
  ): Promise<HotelReviewPhotoPermission> {
    const consent = await this.prisma.hotelInfoRequestConsent.findFirst({
      where: { personId, kind: "display_authorisation", revisionHash, deletedAt: null },
      orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
      select: { granted: true, withdrawnAt: true },
    });
    return reviewPhotoPermission(consent);
  }

  /** The request's corrections, newest first. */
  private correctionsOf(requestId: string): Promise<SubmissionCorrectionRow[]> {
    return this.prisma.hotelInfoRequestCorrection.findMany({
      where: { requestId, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, message: true, createdAt: true, handledAt: true },
    });
  }
}
