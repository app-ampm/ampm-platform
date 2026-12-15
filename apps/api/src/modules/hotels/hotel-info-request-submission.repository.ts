import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/*
 * The read side of a submitted request for the staff review (plan §4.6, Slice 8b): its latest revision's
 * answers, the live contributors, the submitter's answer to 7.5 on that revision, and the corrections.
 * HotelsModule-owned on purpose — HotelFormModule imports HotelsModule, so the staff reader cannot inject
 * the hotel-form repositories; these are plain reads of the request's own tables, scoped by the service.
 */

/** A live contributor, by name and designation, and whether their mobile was checked by SMS. */
export interface SubmissionContributorRow {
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

/** The submission's raw rows; the service shapes them into the view. */
export interface SubmissionData {
  readonly revision: number;
  readonly submittedAt: Date;
  /** The revision's `answers_json`; the service parses it through `hotelFormRevisionAnswers`. */
  readonly answers: unknown;
  /** The submitter's 7.5 on this revision: true for Yes, false for No, null when none was recorded. */
  readonly displayGranted: boolean | null;
  readonly contributors: SubmissionContributorRow[];
  readonly corrections: SubmissionCorrectionRow[];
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
      },
    });
    if (revision === null) return null;
    return {
      revision: revision.revision,
      submittedAt: revision.submittedAt,
      answers: revision.answers,
      displayGranted: await this.displayGrantedOf(
        revision.submittedByPersonId,
        revision.answersHash,
      ),
      contributors: await this.contributorsOf(requestId),
      corrections: await this.correctionsOf(requestId),
    };
  }

  /** The request's live contributors, oldest first. */
  private contributorsOf(requestId: string): Promise<SubmissionContributorRow[]> {
    return this.prisma.hotelInfoRequestPerson.findMany({
      where: { requestId, removedAt: null, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, fullName: true, designation: true, phoneVerifiedAt: true },
    });
  }

  /** The submitter's 7.5 on this revision: their display consent bound to its hash; null when none. */
  private async displayGrantedOf(personId: string, revisionHash: string): Promise<boolean | null> {
    const consent = await this.prisma.hotelInfoRequestConsent.findFirst({
      where: { personId, kind: "display_authorisation", revisionHash, deletedAt: null },
      orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
      select: { granted: true },
    });
    return consent === null ? null : consent.granted;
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
