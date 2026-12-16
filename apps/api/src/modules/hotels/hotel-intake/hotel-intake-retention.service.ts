import { Injectable } from "@nestjs/common";
import {
  hotelIntakeRetentionCategory,
  type HotelIntakeRetentionApplied,
  type HotelIntakeRetentionApproval,
  type HotelIntakeRetentionCandidate,
  type HotelIntakeRetentionCandidates,
  type HotelIntakeRetentionCategory,
  type HotelIntakeRetentionResult,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { DocumentIntakePurgeService } from "../../documents/document-intake-purge.service.js";
import { MediaIntakePurgeService } from "../../media/media-intake-purge.service.js";
import { CONTRIBUTOR_ENTITY } from "./hotel-intake-contributors.service.js";
import { HotelIntakeMaskRepository } from "./hotel-intake-mask.repository.js";
import {
  HotelIntakeRetentionRepository,
  type CandidateRow,
  type FileToPurge,
} from "./hotel-intake-retention.repository.js";
import { masksPeople, retentionCutoff, retentionSince } from "./hotel-intake-retention.rules.js";

/** What one approved request's clean-up did. */
type Counts = Pick<HotelIntakeRetentionApplied, "people" | "files" | "traces">;

const skipped = (requestId: string): HotelIntakeRetentionApplied => ({
  requestId,
  outcome: "skipped",
  people: 0,
  files: 0,
  traces: 0,
});

function candidateOf(
  category: HotelIntakeRetentionCategory,
  row: CandidateRow,
  consents: number,
): HotelIntakeRetentionCandidate {
  return {
    category,
    requestId: row.id,
    reference: row.reference,
    hotelName: row.displayLabel ?? row.hotel?.name ?? row.proposedName ?? row.reference,
    status: row.status,
    since: retentionSince(category, row).toISOString(),
    people: masksPeople(category) ? row._count.people : 0,
    files: row._count.files,
    traces: category === "traces" ? row._count.challenges + consents : 0,
  };
}

/**
 * The hotel form's retention clean-ups (Slice 14c, D-201; plan decision 20). Nothing is deleted
 * automatically: the candidates are proposals, read as of now, and only the Super Admin's approval of a
 * category for chosen requests applies it, each request read again under its lock. Traces lose their
 * address, browser and claim; people are masked (as the contributor tool masks); files are purged
 * through the documents and media modules, bytes and all, before the request's own writes, so a retried
 * approval finishes a failed one. Each request applied is audited `approve`, each person masked `update`,
 * each document or photo purged `delete`.
 */
@Injectable()
export class HotelIntakeRetentionService {
  constructor(
    private readonly repo: HotelIntakeRetentionRepository,
    private readonly masking: HotelIntakeMaskRepository,
    private readonly documents: DocumentIntakePurgeService,
    private readonly media: MediaIntakePurgeService,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  async candidates(now: Date = new Date()): Promise<HotelIntakeRetentionCandidates> {
    const candidates: HotelIntakeRetentionCandidate[] = [];
    for (const category of hotelIntakeRetentionCategory.options) {
      const cutoff = retentionCutoff(category, now);
      const rows = await this.repo.candidates(category, cutoff);
      const consents =
        category === "traces"
          ? await this.repo.tracedConsents(
              rows.map((row) => row.id),
              cutoff,
            )
          : new Map<string, number>();
      for (const row of rows)
        candidates.push(candidateOf(category, row, consents.get(row.id) ?? 0));
    }
    return { asOf: now.toISOString(), candidates };
  }

  async approve(
    body: HotelIntakeRetentionApproval,
    principal: Principal,
    now: Date = new Date(),
  ): Promise<HotelIntakeRetentionResult> {
    const by = staffId(principal);
    const cutoff = retentionCutoff(body.category, now);
    const items: HotelIntakeRetentionApplied[] = [];
    for (const requestId of body.requestIds) {
      if (!(await this.repo.stillDue(requestId, body.category, cutoff))) {
        items.push(skipped(requestId));
        continue;
      }
      items.push(await this.applyOne(requestId, body.category, cutoff, by, now));
    }
    return { items };
  }

  /** One request: its files purged first, then its own writes and audit in one transaction. */
  private async applyOne(
    requestId: string,
    category: HotelIntakeRetentionCategory,
    cutoff: Date,
    by: string,
    at: Date,
  ): Promise<HotelIntakeRetentionApplied> {
    const files = await this.purgeFiles(requestId, category, cutoff, by);
    const counts = await this.prisma.$transaction(async (tx) => {
      await this.repo.lock(requestId, tx);
      const purged = await this.repo.markFilesPurged(
        files.map((file) => file.id),
        at,
        tx,
      );
      const people = masksPeople(category)
        ? await this.maskPeople(requestId, category, by, at, tx)
        : 0;
      const traces =
        category === "traces" ? await this.repo.clearTraces(requestId, cutoff, at, tx) : 0;
      const done: Counts = { people, files: purged, traces };
      await this.audit.record(
        {
          action: "approve",
          entityType: "hotel_info_request",
          entityId: requestId,
          after: { retention: category, ...done },
        },
        tx,
      );
      return done;
    });
    return { requestId, outcome: "applied", ...counts };
  }

  /** The category's files on the request, their documents and photos purged, bytes and all. */
  private async purgeFiles(
    requestId: string,
    category: HotelIntakeRetentionCategory,
    cutoff: Date,
    by: string,
  ): Promise<FileToPurge[]> {
    const files = await this.repo.filesToPurge(requestId, category, cutoff);
    await this.documents.purge(
      files.flatMap((file) => file.documentId ?? []),
      by,
    );
    await this.media.purge(
      files.flatMap((file) => file.mediaId ?? []),
      by,
    );
    return files;
  }

  private async maskPeople(
    requestId: string,
    category: HotelIntakeRetentionCategory,
    by: string,
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const people = await this.repo.peopleToMask(requestId, tx);
    for (const person of people) {
      const cleared = await this.masking.mask(person, by, at, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: CONTRIBUTOR_ENTITY,
          entityId: person.id,
          after: { masked: true, reason: `retention: ${category}`, cleared },
          maskImages: false,
        },
        tx,
      );
    }
    return people.length;
  }
}
