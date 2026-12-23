import {
  capitalised,
  countWord,
  formatShortDay,
  listInWords,
  type ClientDesignCurrent,
  type ClientDesignItem,
  type ClientDesignVersion,
} from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";

import { dueLabel } from "@/features/approvals/approvals.format";
import { whatItIs } from "@/features/designs/design-look";

/* What a family reads about what AMPM designs for them (CP-28, CP-29, D-337). No fetching. */

type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

/** What a design that is not there means, or one of another wedding: the server never says which. */
export const DESIGN_NOT_HERE = {
  title: "This design isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

export const DESIGNS_LINE = "Nothing is made until you say yes to it.";

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * What heads the page: how many are theirs to decide, how many AMPM is changing, and how many are settled.
 *
 * @example
 * designsHeadline(designs); // "One to decide and two settled"
 */
export function designsHeadline(designs: readonly Pick<ClientDesignItem, "standing">[]): string {
  const count = (standing: ClientDesignItem["standing"]): number =>
    designs.filter((design) => design.standing === standing).length;
  const part = (standing: ClientDesignItem["standing"], words: string): string | null => {
    const howMany = count(standing);
    return howMany > 0 ? `${countWord(howMany)} ${words}` : null;
  };
  const parts = [
    part("waiting", "to decide"),
    part("in_progress", "being changed"),
    part("approved", "settled"),
  ].filter((words) => words !== null);
  return parts.length > 0 ? capitalised(listInWords(parts)) : "Your designs";
}

type Version = Pick<
  ClientDesignCurrent | ClientDesignVersion,
  "status" | "versionNumber" | "shared" | "answer"
>;

/** Whoever answered, as the reader is told it: "You", "Kabir". */
const answeredBy = ({ by }: NonNullable<Version["answer"]>, readerId: string): string =>
  by.id === readerId ? "You" : given(by.name);

/**
 * What happened with one version, for its card and under its name.
 *
 * @example
 * versionLine(version, me, now); // "Kabir asked for changes on 2 Nov"
 */
export function versionLine(version: Version, readerId: string, now: Date): string {
  const { status, answer, shared } = version;
  if (!answer) {
    const day = formatShortDay(shared.at, now);
    return status === "superseded" ? `Shared ${day}, then replaced` : `Shared ${day}`;
  }
  const who = answeredBy(answer, readerId);
  const on = `on ${formatShortDay(answer.at, now)}`;
  switch (status) {
    case "approved":
      return `${who} said yes ${on}`;
    case "rejected":
      return `${who} said no ${on}`;
    case "revision_requested":
      return `${who} asked for changes ${on}`;
    // What a replaced version was answered isn't kept beside it, only that it was, and the words.
    case "superseded":
    case "shared":
      return `${who} answered ${on}`;
  }
}

/** "Version 3, now" for the newest they were shown, "Version 2" for one before it. */
export const versionLabel = (
  { versionNumber }: Pick<Version, "versionNumber">,
  isNewest: boolean,
): string => `Version ${versionNumber}${isNewest ? ", now" : ""}`;

type Placed = Pick<ClientDesignItem, "standing"> & {
  readonly version: Version;
  /** The day AMPM asked for an answer by, while it waits for one. */
  readonly answerBy: string | undefined;
};

/** Where a design stands, on its chip: the day to answer by while it waits for them. */
export function standingChip({ standing, version, answerBy }: Placed, now: Date): Chip {
  if (standing === "waiting")
    return {
      label: answerBy ? dueLabel(answerBy, now) : "To decide",
      tone: "danger",
      icon: "clock",
    };
  if (standing === "approved") return { label: "Settled", tone: "success" };
  if (version.status === "rejected") return { label: "You said no", tone: "neutral", icon: "x" };
  return { label: "Being changed", tone: "warning", icon: "edit" };
}

/** On a version before the one the design stands at, which asks for nothing any more. */
export const EARLIER: Chip = { label: "Earlier version", tone: "neutral" };

/** The chip of a card in the list. */
export const cardChip = ({ standing, current }: ClientDesignItem, now: Date): Chip =>
  standingChip({ standing, version: current, answerBy: current.answerBy }, now);

/**
 * The line of words on a design's card: what it shows, or what they last said of it.
 *
 * @example
 * cardLine(design, me, now); // "Kabir asked for changes on 2 Nov"
 */
export function cardLine({ current }: ClientDesignItem, readerId: string, now: Date): string {
  const { status, summary, answer } = current;
  if (summary && (status === "shared" || status === "approved")) return summary;
  if (answer?.comment) return `“${answer.comment}”`;
  return versionLine(current, readerId, now);
}

/** A card as a screen reader says it, once. */
export function designSpoken(design: ClientDesignItem, readerId: string, now: Date): string {
  const { title, current } = design;
  const words = [title, versionLabel(current, false), whatItIs(design)];
  return [...words, cardChip(design, now).label, cardLine(design, readerId, now)].join(", ");
}

/** Who at AMPM sent it and what it is for: "From Ishaan. Décor drawing, for the Sangeet." */
export const fromLine = (
  design: Pick<ClientDesignItem, "category" | "function">,
  { shared }: Pick<Version, "shared">,
): string => `From ${given(shared.by.name)}. ${whatItIs(design)}.`;
