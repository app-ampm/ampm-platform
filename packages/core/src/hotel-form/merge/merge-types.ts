import type { HotelReviewPhotoPermission } from "../../schemas/hotel-form";
import type {
  HotelFormRevisionAnswers,
  HotelFormRevisionFile,
} from "../../schemas/hotel-form-revision";
import type { HotelMergeDecisionEntry, HotelReviewDraft } from "../../schemas/hotel-form-merge";
import type { HotelStatus } from "../../schemas/hotels-admin";

/*
 * What the merge planner reads (D-198, D-200): the submitted revision, the hotel as the catalogue holds it
 * (none for a new hotel), its live contacts, rooms and venues, the revision's files, the confirmations
 * recorded and the review draft. The planner is pure; the API loads these and gives it a SHA-256.
 */

/** A SHA-256 in hex of a text: the API passes Node's, so the planner stays free of I/O. */
export type MergeHash = (text: string) => string;

/** The hotel's columns a merge compares, as plain JSON (a decimal as a number). */
export type MergeCatalogue = Readonly<Record<string, unknown>>;

/** The hotel as the merge reads it. */
export interface MergeHotel {
  readonly id: string;
  readonly status: HotelStatus;
  readonly fields: MergeCatalogue;
}

/** One live contact of the hotel. */
export interface MergeContact {
  readonly id: string;
  readonly name: string;
  readonly roleTitle: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly isPrimary: boolean;
  /** ISO time, to the millisecond: the seen token of the row. */
  readonly updatedAt: string;
}

/** One live room category or venue of the hotel, its columns as plain JSON (a decimal as a number). */
export interface MergeRow {
  readonly id: string;
  readonly name: string;
  readonly fields: MergeCatalogue;
  /** ISO time, to the millisecond: the seen token of the row. */
  readonly updatedAt: string;
}

/** One file the revision lists, with whether it is kept as a document and still the request's. */
export interface MergeFile extends HotelFormRevisionFile {
  readonly name: string;
  /** The document that keeps it; null for a photo. */
  readonly documentId: string | null;
  /** The media row that keeps a photo; null for a document. */
  readonly mediaId: string | null;
  readonly isDocument: boolean;
  readonly isRemoved: boolean;
  /** Whether an earlier merge of the request filed it on the hotel, which owns it since. */
  readonly isAdopted: boolean;
}

/** A recorded out-of-band confirmation of a contact channel, for this revision. */
export interface MergeConfirmation {
  readonly itemKey: string;
  readonly valueHash: string;
}

/** Everything the planner reads. */
export interface MergeInput {
  readonly revision: number;
  readonly answersHash: string;
  readonly submittedAt: string;
  readonly answers: HotelFormRevisionAnswers;
  readonly photoPermission: HotelReviewPhotoPermission;
  readonly hotel: MergeHotel | null;
  readonly contacts: readonly MergeContact[];
  readonly rooms: readonly MergeRow[];
  readonly venues: readonly MergeRow[];
  readonly files: readonly MergeFile[];
  /** The SHA-256 of each photo in a submitted revision of the request with a Yes to 7.5. */
  readonly showableHashes: readonly string[];
  readonly confirmations: readonly MergeConfirmation[];
  readonly draft: HotelReviewDraft;
  /** For a new hotel: whether the destination chosen exists, and whether its web address is taken. */
  readonly newHotelChecks: { readonly hasDestination: boolean; readonly isSlugTaken: boolean };
  readonly hash: MergeHash;
}

/** A stored decision when it still holds: made on the value now submitted, and one the item offers. */
export function liveDecision(
  entry: HotelMergeDecisionEntry | undefined,
  valueHash: string,
  options: readonly string[],
): HotelMergeDecisionEntry | null {
  if (entry === undefined || entry.valueHash !== valueHash) return null;
  return options.includes(entry.decision) ? entry : null;
}
