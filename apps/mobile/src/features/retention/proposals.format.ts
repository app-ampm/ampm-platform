import {
  BACKUP_KEPT_DAYS,
  formatDay,
  retentionKind,
  type RetentionAnswered,
  type RetentionKeep,
  type RetentionKind,
  type RetentionPolicy,
  type RetentionProposal,
} from "@ampm/core";

/*
 * The words of what AMPM kept long enough (AC-15.8, AC-27.3, D-395): each kind's title and what a yes takes away, one
 * line for each wedding or lead, and what an answer did.
 */

const counted = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

interface KindCopy {
  readonly title: string;
  readonly effect: string;
  readonly kept: (periods: RetentionPolicy) => string;
  /** How much one holds; null where it is always one. */
  readonly holds: ((count: number) => string) | null;
}

const COPY: Readonly<Record<RetentionKind, KindCopy>> = {
  identity_documents: {
    title: "Identity documents",
    effect: "Deletes the copies guests gave us for their hotel, and what we wrote down of each.",
    kept: ({ identityDays }) =>
      `We keep them for ${counted(identityDays, "day", "days")} after a guest leaves.`,
    holds: (count) => counted(count, "document", "documents"),
  },
  guests: {
    title: "Guests of past weddings",
    effect:
      "Erases the guests’ names, how to reach them and all they told us, and deletes the guest lists on file. With the last of them go our notes and photos of what went wrong or was found. The wedding and its numbers stay.",
    kept: ({ guestMonths }) =>
      `We keep them for ${counted(guestMonths, "month", "months")} after the wedding is closed, and never past 12 months after it.`,
    holds: (count) =>
      count > 0
        ? counted(count, "guest", "guests")
        : "No guests left, only what we wrote about them",
  },
  leads: {
    title: "Old leads",
    effect:
      "Clears who asked, what we wrote about them and their demo login. The lead still counts in your numbers.",
    kept: ({ leadMonths }) =>
      `We keep them for ${counted(leadMonths, "month", "months")} after they are closed.`,
    holds: null,
  },
};

/** What a yes does not reach at once, said before it is given. */
export const BACKUP_WORDS = `Our backups still hold it for up to ${BACKUP_KEPT_DAYS} days.`;

export const proposalTitle = (kind: RetentionKind): string => COPY[kind].title;

export const proposalEffect = (kind: RetentionKind): string => COPY[kind].effect;

/** What a yes takes away, and how long AMPM keeps it, for the kind's card. */
export const proposalIntro = (kind: RetentionKind, periods: RetentionPolicy): string =>
  `${COPY[kind].effect} ${COPY[kind].kept(periods)}`;

/** A kind with those that wait of it; a kind with none is left out. */
export interface ProposalGroupItems {
  readonly kind: RetentionKind;
  readonly items: readonly RetentionProposal[];
}

export function proposalGroups(items: readonly RetentionProposal[]): ProposalGroupItems[] {
  return retentionKind.options.flatMap((kind) => {
    const its = items.filter((item) => item.kind === kind);
    return its.length > 0 ? [{ kind, items: its }] : [];
  });
}

/** When it goes, as it is written after how much it is. */
function whenItGoes({ goesOn, isLate, kept }: RetentionProposal): string {
  if (kept) {
    const who = kept.by ? ` by ${kept.by}` : "";
    return `Kept until ${formatDay(kept.until)}${who}: ${kept.reason}`;
  }
  return `${isLate ? "Was due by" : "Due by"} ${formatDay(goesOn)}`;
}

/**
 * The line under one.
 *
 * @example
 * proposalLine(guests); // "240 guests. Was due by 16 Dec 2026"
 */
export function proposalLine(proposal: RetentionProposal): string {
  const holds = COPY[proposal.kind].holds?.(proposal.count);
  return holds ? `${holds}. ${whenItGoes(proposal)}` : whenItGoes(proposal);
}

const outcomes = (items: readonly RetentionAnswered[], outcome: RetentionAnswered["outcome"]) =>
  items.filter((item) => item.outcome === outcome).length;

/** What was no longer there to answer, as another sentence. */
function noLongerDue(items: readonly RetentionAnswered[]): readonly string[] {
  const skipped = outcomes(items, "skipped");
  if (skipped === 0) return [];
  return [`${skipped} ${skipped === 1 ? "was" : "were"} no longer due.`];
}

export interface Said {
  readonly title: string;
  readonly description?: string;
  readonly tone: "success" | "warning";
}

const said = (title: string, more: readonly string[], tone: Said["tone"] = "success"): Said => ({
  title,
  ...(more.length > 0 ? { description: more.join(" ") } : {}),
  tone,
});

/** What a yes did. */
export function clearedWords(items: readonly RetentionAnswered[]): Said {
  const failed = outcomes(items, "failed");
  const cleared = outcomes(items, "cleared");
  const more = noLongerDue(items);
  if (failed === 0) return said(`Deleted ${cleared}`, more);
  const left = `${failed} ${failed === 1 ? "isn’t" : "aren’t"} all gone yet. Your yes is kept, and we try again every night.`;
  return said(`Deleted ${cleared} of ${items.length}`, [left, ...more], "warning");
}

/** What keeping them longer did. */
export function keptWords(items: readonly RetentionAnswered[]): Said {
  return said(`${outcomes(items, "kept")} kept longer`, noLongerDue(items));
}

export type KeepSpan = `${RetentionKeep["days"]}`;

export const KEEP_SPANS: readonly KeepSpan[] = ["30", "90", "180", "365"];

export const KEEP_SPAN_WORDS: Readonly<Record<KeepSpan, string>> = {
  "30": "30 days",
  "90": "90 days",
  "180": "Half a year",
  "365": "A year",
};

export const KEEP_SPAN_DAYS: Readonly<Record<KeepSpan, RetentionKeep["days"]>> = {
  "30": 30,
  "90": 90,
  "180": 180,
  "365": 365,
};
