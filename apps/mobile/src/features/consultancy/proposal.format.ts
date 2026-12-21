import {
  formatMoment,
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

/** Today as the API's expiry check reads it: the UTC calendar day. */
export function utcToday(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * A shared version whose validity has passed: the client can no longer accept or decline it, only ask
 * AMPM to refresh it (CP-10). A decided or replaced version is never "expired".
 *
 * @example
 * isExpiredForDecision(proposal, new Date()); // true once valid_until is behind us
 */
export function isExpiredForDecision(
  proposal: Pick<HotelProposalClientView, "status" | "validUntil">,
  now: Date,
): boolean {
  return proposal.status === "shared" && isProposalExpired(proposal.validUntil, utcToday(now));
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

/** The line under a comment: who wrote it (staff marked "AMPM") and when, "Meera from AMPM, 5 Nov 2026, 18:02". */
export function commentMeta(comment: ProposalCommentView): string {
  const name = givenName(comment);
  const who = comment.author.side === "ampm" && name ? `${name} from AMPM` : firstName(comment);
  return `${who}, ${formatMoment(comment.createdAt)}`;
}

/** What a screen reader says before a comment. */
export function spokenAuthor(comment: ProposalCommentView, reader: ThreadSide): string {
  return comment.author.side === reader ? "You said" : `${firstName(comment)} said`;
}
