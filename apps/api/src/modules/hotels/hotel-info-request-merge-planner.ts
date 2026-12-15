import { createHash } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  EMPTY_HOTEL_REVIEW_DRAFT,
  errors,
  hotelFormRevisionAnswers,
  hotelFormRevisionFiles,
  hotelReviewDraft,
  planMerge,
  type HotelFormPhotoPermission,
  type HotelReviewDraft,
  type MergeFile,
  type MergeInput,
  type MergePlan,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { slugify } from "./hotel-import.js";
import { HotelInfoRequestMergeRowsRepository } from "./hotel-info-request-merge-rows.repository.js";
import {
  HotelInfoRequestMergeRepository,
  type MergeHotelRow,
  type MergeStateRow,
} from "./hotel-info-request-merge.repository.js";
import {
  HotelInfoRequestSubmissionRepository,
  type SubmissionData,
} from "./hotel-info-request-submission.repository.js";
import { NO_SUBMISSION_YET } from "./hotel-info-request-submission.service.js";
import type { RequestRow } from "./hotel-info-requests.repository.js";

/** The merge's SHA-256, in hex: what the planner hashes with and the API stores. */
export const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

/** A new hotel's settings: where it goes, and its name and web address once decided. */
export interface NewHotelPlan {
  readonly destinationId: string | null;
  readonly name: string | null;
  readonly slug: string | null;
}

/** A plan with everything it was made from. */
export interface LoadedPlan {
  readonly input: MergeInput;
  readonly plan: MergePlan;
  readonly state: MergeStateRow;
  readonly hotel: MergeHotelRow | null;
  readonly submittedAt: Date;
  readonly newHotel: NewHotelPlan | null;
}

const HOTEL_GONE = "The hotel this request is for was deleted";

/** The stored draft, or the empty one when there is none or it no longer reads. */
function draftOf(state: MergeStateRow): HotelReviewDraft {
  const parsed = hotelReviewDraft.safeParse(state.reviewDraft);
  return parsed.success ? parsed.data : EMPTY_HOTEL_REVIEW_DRAFT;
}

function photoPermissionOf(granted: boolean | null): HotelFormPhotoPermission {
  if (granted === null) return "none";
  return granted ? "yes" : "no";
}

/** The revision's files, each with what keeps it and whether the request still holds it. */
function filesOf(data: SubmissionData): MergeFile[] {
  const rows = new Map(data.files.map((row) => [row.id, row]));
  return hotelFormRevisionFiles.parse(data.revisionFiles).flatMap((file) => {
    const row = rows.get(file.id);
    if (row === undefined || row.storedAt === null) return [];
    return [
      {
        ...file,
        name: row.originalName,
        documentId: row.documentId,
        mediaId: row.mediaId,
        isDocument: row.documentId !== null,
        isRemoved: row.status === "removed",
      },
    ];
  });
}

/** The name the plan gives a new hotel: the reviewer's edit, else the hotel's answer. */
function plannedName(plan: MergePlan): string | null {
  const item = plan.items.find((entry) => entry.key === "field:name");
  const value = item?.resolved === "edit" ? item.decision?.value : item?.incoming;
  return typeof value === "string" ? value : null;
}

/**
 * Loads what a merge is planned from and plans it (D-198): the latest revision, the review draft, the
 * hotel's columns, live contacts, rooms and venues (through `client`, so the merge re-plans inside its transaction after
 * its locks), the channel confirmations, and for a new hotel its destination and web address.
 */
@Injectable()
export class HotelInfoRequestMergePlanner {
  constructor(
    private readonly submissions: HotelInfoRequestSubmissionRepository,
    private readonly merges: HotelInfoRequestMergeRepository,
    private readonly rows: HotelInfoRequestMergeRowsRepository,
  ) {}

  /** Plans the merge of a request, which must have a submission (else 404). */
  async load(row: RequestRow, client?: Prisma.TransactionClient): Promise<LoadedPlan> {
    const data = await this.submissions.read(row.id);
    if (data === null) throw errors.notFound(NO_SUBMISSION_YET);
    const state = await this.merges.mergeState(row.id, client);
    if (state === null) throw errors.notFound();
    const hotel = row.hotelId === null ? null : await this.merges.hotel(row.hotelId, client);
    if (row.hotelId !== null && hotel === null) throw errors.conflict(HOTEL_GONE);
    const draft = draftOf(state);
    const base: MergeInput = {
      revision: data.revision,
      answersHash: data.answersHash,
      submittedAt: data.submittedAt.toISOString(),
      answers: hotelFormRevisionAnswers.parse(data.answers),
      photoPermission: photoPermissionOf(data.displayGranted),
      hotel: hotel === null ? null : { id: hotel.id, status: hotel.status, fields: hotel.fields },
      contacts: hotel === null ? [] : await this.merges.liveContacts(hotel.id, client),
      rooms: hotel === null ? [] : await this.rows.liveRooms(hotel.id, client),
      venues: hotel === null ? [] : await this.rows.liveVenues(hotel.id, client),
      showableHashes: await this.rows.showableHashes(row.id, client),
      files: filesOf(data),
      confirmations: await this.merges.confirmations(row.id, data.revision, client),
      draft,
      newHotelChecks: { hasDestination: true, isSlugTaken: false },
      hash: sha256,
    };
    if (hotel !== null) {
      return {
        input: base,
        plan: planMerge(base),
        state,
        hotel,
        submittedAt: data.submittedAt,
        newHotel: null,
      };
    }
    return this.planNewHotel(row, base, state, data.submittedAt, client);
  }

  /** A new hotel's plan: its destination must exist, and its web address be free. */
  private async planNewHotel(
    row: RequestRow,
    base: MergeInput,
    state: MergeStateRow,
    submittedAt: Date,
    client?: Prisma.TransactionClient,
  ): Promise<LoadedPlan> {
    const destinationId = base.draft.newHotel?.destinationId ?? row.proposedDestinationId;
    const name = plannedName(planMerge(base));
    const slug = base.draft.newHotel?.slug ?? (name === null ? null : slugify(name) || null);
    const input: MergeInput = {
      ...base,
      newHotelChecks: {
        hasDestination:
          destinationId !== null && (await this.merges.destinationExists(destinationId)),
        isSlugTaken: slug !== null && (await this.merges.slugTaken(slug, client)),
      },
    };
    const newHotel = { destinationId, name, slug };
    return { input, plan: planMerge(input), state, hotel: null, submittedAt, newHotel };
  }
}
