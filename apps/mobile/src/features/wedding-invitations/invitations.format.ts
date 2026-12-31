import {
  areWordsWhole,
  formatNearDay,
  type InvitationDetail,
  type InvitationListItem,
  type InvitationVersion,
} from "@ampm/core";

import { typeName } from "@/features/invitations/invitation-look";
import { pictureBlocker, type ShareBlocker } from "@/features/shown-versions/share-blocker";
import {
  nextVersionNumber,
  PUT_AWAY,
  TEAM_ONLY,
  versionChip,
  versionName,
  type Chip,
} from "@/features/shown-versions/version.format";
import { versionStands } from "@/features/wedding-designs/designs.format";
import type { RecordNoun } from "@/features/shown-versions/version-moves";

/* What the team reads about what a wedding's guests will be sent (TW-41, D-338). No fetching. */

/** What the sheets that ask before a move call it. */
export const INVITATION_NOUN: RecordNoun = {
  name: "invitation",
  parts: "its words and its pictures",
};

/** Where an invitation stands, as its card's chip reads: what its current version says, unless it is put away. */
export function invitationChip(
  { status, current }: Pick<InvitationListItem, "status" | "current">,
  now: Date,
): Chip {
  if (status === "closed") return PUT_AWAY;
  return current ? versionChip(current, now) : TEAM_ONLY;
}

/** The line under an invitation's name on its own page: how its version stands with the family. */
export function invitationStands(
  { status }: Pick<InvitationListItem, "status">,
  version: InvitationVersion | null,
  now: Date,
): string {
  if (status === "closed") return "Put away";
  return version ? versionStands(version, now) : "Not written yet";
}

/** "Start version 3" */
export const startLabel = (invitation: Pick<InvitationDetail, "versions">): string =>
  `Start version ${nextVersionNumber(invitation)}`;

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * The line of words on an invitation's card: who shared which version and when, or what the family said of it.
 *
 * @example
 * invitationLine(invitation, now); // "Shared 5 November by Ishaan, version 1."
 */
export function invitationLine({ current }: InvitationListItem, now: Date): string {
  if (!current) return "Nobody has written it yet.";
  const { status, summary, answer, shared, versionNumber } = current;
  if (status === "draft") return summary ?? `Version ${versionNumber} is being written.`;
  if (status === "shared" && shared) {
    return `Shared ${formatNearDay(shared.at, now)} by ${given(shared.by.name)}, version ${versionNumber}.`;
  }
  return answer?.comment ? `“${answer.comment}”` : `${versionStands(current, now)}.`;
}

/** A card as a screen reader says it, once. */
export const invitationSpoken = (invitation: InvitationListItem, now: Date): string =>
  [
    invitation.title,
    typeName(invitation.type),
    versionName(invitation),
    invitationChip(invitation, now).label,
    invitationLine(invitation, now),
  ].join(", ");

/** How many, and how many wait for the family: "3 invitations, one with the family". */
export function invitationsStanding(
  invitations: readonly Pick<InvitationListItem, "status">[],
): string {
  const count = (status: InvitationListItem["status"]): number =>
    invitations.filter((each) => each.status === status).length;
  const inUse = invitations.length - count("closed");
  const parts = [
    `${inUse} ${inUse === 1 ? "invitation" : "invitations"}`,
    count("review") > 0 ? `${count("review")} with the family` : null,
    count("approved") > 0 ? `${count("approved")} they said yes to` : null,
  ];
  return parts.filter(Boolean).join(", ");
}

/** What still has to be written; null once everyone is written to. */
export function wordsMissing(words: InvitationVersion["words"]): string | null {
  if (areWordsWhole(words)) return null;
  if (words.length === 0) return "Write the words first";
  const has = words.some(({ side }) => side === "bride") ? "groom" : "bride";
  return `Write the words for the ${has}’s side too`;
}

/**
 * What keeps an invitation's draft from the family, as the server decides it: words for everyone, and any picture
 * checked and AMPM's to use. It may go with no picture at all.
 *
 * @example
 * shareBlocker({ words: [], pictures: [] })?.title; // "Write the words first"
 */
export function shareBlocker({
  words,
  pictures,
}: Pick<InvitationVersion, "words" | "pictures">): ShareBlocker | null {
  const missing = wordsMissing(words);
  return missing
    ? { title: missing, text: "The family says yes to every word their guests will read." }
    : pictureBlocker(pictures);
}

/** What the family sees and is asked. */
export function asksFor({
  words,
  pictures,
}: Pick<InvitationVersion, "words" | "pictures">): string {
  const what = words.length > 1 ? "the words for both sides" : "the words";
  const seen =
    pictures.length === 0
      ? `They see ${what} without a picture, as there is none yet`
      : `They see ${what} and ${pictures.length === 1 ? "the picture" : `the ${pictures.length} pictures`}`;
  return `${seen}, and say yes to all of it, ask for changes or say no. Their yes sends nothing to the guests.`;
}

/** Which version's pictures the next one can begin with: the newest's, when it has any. */
export const picturesBefore = ({
  versions,
}: Pick<InvitationDetail, "versions">): InvitationVersion | undefined => {
  const [newest] = versions;
  return newest && newest.pictures.length > 0 ? newest : undefined;
};
