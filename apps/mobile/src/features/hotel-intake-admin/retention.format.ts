import {
  formatDay,
  hotelIntakeRetentionCategory,
  HOTEL_INTAKE_RETENTION_MONTHS,
  type HotelIntakeRetentionApplied,
  type HotelIntakeRetentionCandidate,
  type HotelIntakeRetentionCategory,
} from "@ampm/core";

/*
 * The words of the clean-ups page (Slice 14d, D-201; plan decision 20): each kind's title and what it
 * takes away, the forms grouped by kind, and what a yes did.
 */

interface CategoryCopy {
  readonly title: string;
  /** What approving the category does, in one line. */
  readonly effect: string;
}

const COPY: Record<HotelIntakeRetentionCategory, CategoryCopy> = {
  traces: {
    title: "Traces of old codes",
    effect: "Takes away the addresses, browsers and details kept with old codes and old yeses.",
  },
  expired_people: {
    title: "People on forms that ran out",
    effect: "Clears the details of people whose form ran out before it was sent.",
  },
  closed_requests: {
    title: "Forms we turned down or closed",
    effect: "Clears the people’s details and deletes the files still on the form.",
  },
  declined_files: {
    title: "Files we did not take",
    effect: "Deletes the files we left out when we added the form to a hotel.",
  },
  merged_contributors: {
    title: "People on forms we used",
    effect: "Clears the details of people who filled in a form we added to a hotel.",
  },
};

export function retentionTitle(category: HotelIntakeRetentionCategory): string {
  return COPY[category].title;
}

/** What approving does and after how long, for the category's card. */
export function retentionEffect(category: HotelIntakeRetentionCategory): string {
  return `${COPY[category].effect} We keep them for ${HOTEL_INTAKE_RETENTION_MONTHS[category]} months.`;
}

/** A category with its candidates, in the contract's order; categories with none are left out. */
export interface RetentionGroup {
  readonly category: HotelIntakeRetentionCategory;
  readonly candidates: readonly HotelIntakeRetentionCandidate[];
}

export function retentionGroups(
  candidates: readonly HotelIntakeRetentionCandidate[],
): RetentionGroup[] {
  return hotelIntakeRetentionCategory.options.flatMap((category) => {
    const matching = candidates.filter((candidate) => candidate.category === category);
    return matching.length > 0 ? [{ category, candidates: matching }] : [];
  });
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/**
 * What approving a candidate would clear, zeros left out.
 *
 * @example
 * candidateClears({ people: 1, files: 2, traces: 0 }); // "1 person, 2 files"
 */
export function candidateClears(
  counts: Pick<HotelIntakeRetentionCandidate, "people" | "files" | "traces">,
): string {
  const parts = [
    counts.people > 0 ? plural(counts.people, "person", "people") : null,
    counts.files > 0 ? plural(counts.files, "file", "files") : null,
    counts.traces > 0 ? plural(counts.traces, "trace", "traces") : null,
  ];
  return parts.filter((part) => part !== null).join(", ") || "Nothing left to clear";
}

/** A candidate's line: its hotel, reference and the day its period ran from. */
export function candidateLabel(candidate: HotelIntakeRetentionCandidate): string {
  return `${candidate.hotelName}, ${candidate.reference}, since ${formatDay(candidate.since)}`;
}

/**
 * What an approval did, for the toast.
 *
 * @example
 * approvalText(items); // "Cleared 2 forms. 1 was no longer due."
 */
export function approvalText(items: readonly HotelIntakeRetentionApplied[]): string {
  const applied = items.filter((item) => item.outcome === "applied").length;
  const skipped = items.length - applied;
  const done = `Cleared ${plural(applied, "form", "forms")}`;
  return skipped === 0
    ? done
    : `${done}. ${skipped} ${skipped === 1 ? "was" : "were"} no longer due.`;
}
