import type {
  InvitationDetail,
  InvitationPicturesFrom,
  InvitationVersion,
  InvitationWords,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { picturesBefore } from "./invitations.format";

/* What the form for a version's words holds and sends (TW-41, D-338). No fetching, no rendering. */

/** One text for everyone, or one for each side. */
export type WordsMode = "both" | "sides";

export interface WordsDraft {
  readonly mode: WordsMode;
  readonly both: string;
  readonly bride: string;
  readonly groom: string;
  readonly summary: string;
  readonly picturesFrom: InvitationPicturesFrom;
}

const textOf = (words: InvitationWords, side: InvitationWords[number]["side"]): string =>
  words.find((each) => each.side === side)?.text ?? "";

/** What a new version can begin with, the likeliest first. */
export function picturesFromChoices(
  invitation: Pick<InvitationDetail, "versions" | "design">,
): readonly SelectOption<InvitationPicturesFrom>[] {
  const before = picturesBefore(invitation);
  const { design } = invitation;
  const choices: SelectOption<InvitationPicturesFrom>[] = [];
  if (before) {
    const label = `Those of version ${before.versionNumber}`;
    choices.push({ value: "version_before", label });
  }
  if (design?.isAgreed) {
    choices.push({ value: "design", label: `Those they said yes to in ${design.title}` });
  }
  return [...choices, { value: "nothing", label: "None yet" }];
}

/**
 * The draft a words sheet opens on: the version's own, or for a new one the words of the version before it, so that only
 * what changed has to be written.
 */
export const draftFromWords = ({
  invitation,
  version,
}: {
  readonly invitation: Pick<InvitationDetail, "versions" | "design">;
  readonly version: InvitationVersion | null;
}): WordsDraft => {
  const words = (version ?? invitation.versions[0])?.words ?? [];
  const hasSides = words.some(({ side }) => side !== "both");
  return {
    mode: hasSides ? "sides" : "both",
    both: textOf(words, "both"),
    bride: textOf(words, "bride"),
    groom: textOf(words, "groom"),
    summary: version?.summary ?? "",
    picturesFrom: picturesFromChoices(invitation)[0]?.value ?? "nothing",
  };
};

/** The words as they are sent: those that are written, of the mode that is on. */
export function wordsBody(draft: WordsDraft): InvitationWords {
  const sides = draft.mode === "both" ? (["both"] as const) : (["bride", "groom"] as const);
  return sides.flatMap((side) => {
    const text = textOrNull(withoutNul(draft[side]));
    return text ? [{ side, text }] : [];
  });
}

/**
 * The same words when the way they are written changes: what is there for everyone begins both sides, and the bride's
 * begins what is for everyone, unless something is written there already.
 */
export function inMode(draft: WordsDraft, mode: WordsMode): Partial<WordsDraft> {
  if (mode === "both") return { mode, both: draft.both || draft.bride || draft.groom };
  return { mode, bride: draft.bride || draft.both, groom: draft.groom || draft.both };
}
