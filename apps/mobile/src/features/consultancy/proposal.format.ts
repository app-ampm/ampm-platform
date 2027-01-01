import {
  formatMoment,
  formatNearDay,
  isProposalExpired,
  PROPOSAL_COMMENT_MAX,
  type HotelProposalClientView,
  type HotelProposalStatus,
  type ProposalCommentView,
} from "@ampm/core";

/** The longest comment the API takes (proposalCommentCreate). */
export const COMMENT_MAX_LENGTH = PROPOSAL_COMMENT_MAX;

/** Which side of a thread the reader is on. */
export type ThreadSide = ProposalCommentView["author"]["side"];

/**
 * What one version is called. Its number never stands alone on a line of its own.
 *
 * @example
 * versionTitle(3); // "Proposal, version 3"
 */
export const versionTitle = (versionNumber: number): string =>
  `Proposal, version\u00a0${versionNumber}`;

type OfferDay = Pick<HotelProposalClientView, "status" | "validUntil">;

/**
 * A shared version whose last day is over in India, as the API counts it (D-282): the client can no longer
 * accept or decline it, only ask AMPM to refresh it (CP-10). A decided or replaced version is never
 * "expired".
 *
 * @example
 * isExpiredForDecision(proposal, new Date()); // true once valid_until is behind us
 */
export function isExpiredForDecision(proposal: OfferDay, now: Date): boolean {
  return proposal.status === "shared" && isProposalExpired(proposal.validUntil, now);
}

/**
 * What a card says of an offer whose last day is over, in place of how long the hotel holds it (D-282);
 * null while it stands or has no last day.
 *
 * @example
 * endedLine({ status: "shared", validUntil: "2026-12-20" }, now); // "The hotel held its price until 20 December. …"
 */
export function endedLine(proposal: OfferDay, now: Date): string | null {
  if (!proposal.validUntil || !isExpiredForDecision(proposal, now)) return null;
  const day = formatNearDay(proposal.validUntil, now, { day: "written" });
  return `The hotel held its price until ${day}. We can ask for a new one.`;
}

/** A version's thread takes comments while the client may still act on it. */
export function isThreadOpen(status: HotelProposalStatus): boolean {
  return status === "shared" || status === "revision_requested";
}

/** The version that replaced this one: the newest that is not itself replaced (none if this is it). */
export function currentVersion(
  proposal: HotelProposalClientView,
  versions: readonly HotelProposalClientView[],
): HotelProposalClientView | undefined {
  if (proposal.status !== "superseded") return undefined;
  return [...versions]
    .filter((version) => version.status !== "superseded")
    .sort((a, b) => b.versionNumber - a.versionNumber)[0];
}

/** The versions newest first, as the timeline lists them. */
export function versionsNewestFirst(
  versions: readonly HotelProposalClientView[],
): HotelProposalClientView[] {
  return [...versions].sort((a, b) => b.versionNumber - a.versionNumber);
}

function givenName(comment: ProposalCommentView): string | undefined {
  return comment.author.name?.trim().split(/\s+/)[0] || undefined;
}

function firstName(comment: ProposalCommentView): string {
  return givenName(comment) ?? (comment.author.side === "ampm" ? "AMPM" : "Client");
}

/** Who wrote a comment, staff marked as AMPM's: "Meera from AMPM", "Kabir". */
function commentAuthor(comment: ProposalCommentView): string {
  const name = givenName(comment);
  return comment.author.side === "ampm" && name ? `${name} from AMPM` : firstName(comment);
}

/** The line under a comment: who wrote it and when, "Meera from AMPM, 5 November 2026, 18:02". */
export function commentMeta(comment: ProposalCommentView): string {
  return `${commentAuthor(comment)}, ${formatMoment(comment.createdAt)}`;
}

/** The same with the day alone, for a thread of a few: "Meera from AMPM, 5 November". */
export function commentDay(comment: ProposalCommentView, now: Date): string {
  return `${commentAuthor(comment)}, ${formatNearDay(comment.createdAt, now)}`;
}

/** What a screen reader says before a comment. */
export function spokenAuthor(comment: ProposalCommentView, reader: ThreadSide): string {
  return comment.author.side === reader ? "You said" : `${firstName(comment)} said`;
}
