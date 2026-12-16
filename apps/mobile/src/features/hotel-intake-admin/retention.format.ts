import {
  formatDay,
  hotelIntakeRetentionCategory,
  HOTEL_INTAKE_RETENTION_MONTHS,
  type HotelIntakeRetentionApplied,
  type HotelIntakeRetentionCandidate,
  type HotelIntakeRetentionCategory,
} from "@ampm/core";

/*
 * The words of the retention clean-ups screen (Slice 14d, D-201; plan decision 20): each category's
 * title and what approving it does, the candidates grouped by category, and what an approval did.
 */

interface CategoryCopy {
  readonly title: string;
  /** What approving the category does, in one line. */
  readonly effect: string;
}

const COPY: Record<HotelIntakeRetentionCategory, CategoryCopy> = {
  traces: {
    title: "Code and consent traces",
    effect: "Clears the addresses, browsers and claimed details kept with old codes and consents.",
  },
  expired_people: {
    title: "People on expired requests",
    effect: "Masks the people on requests that expired without being submitted.",
  },
  closed_requests: {
    title: "Rejected and revoked requests",
    effect: "Masks the people and deletes the files the request still holds, bytes and all.",
  },
  declined_files: {
    title: "Files a merge declined",
    effect: "Deletes the files a merge did not take, bytes and all.",
  },
  merged_contributors: {
    title: "Contributors on merged requests",
    effect: "Masks the people who filled in a request that was merged.",
  },
};

export function retentionTitle(category: HotelIntakeRetentionCategory): string {
  return COPY[category].title;
}

/** What approving does and after how long, for the category's card. */
export function retentionEffect(category: HotelIntakeRetentionCategory): string {
  return `${COPY[category].effect} After ${HOTEL_INTAKE_RETENTION_MONTHS[category]} months.`;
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
 * candidateClears({ people: 1, files: 2, traces: 0 }); // "1 person · 2 files"
 */
export function candidateClears(
  counts: Pick<HotelIntakeRetentionCandidate, "people" | "files" | "traces">,
): string {
  const parts = [
    counts.people > 0 ? plural(counts.people, "person", "people") : null,
    counts.files > 0 ? plural(counts.files, "file", "files") : null,
    counts.traces > 0 ? plural(counts.traces, "trace", "traces") : null,
  ];
  return parts.filter((part) => part !== null).join(" · ") || "Nothing left to clear";
}

/** A candidate's line: its hotel, reference and the day its period ran from. */
export function candidateLabel(candidate: HotelIntakeRetentionCandidate): string {
  return `${candidate.hotelName} · ${candidate.reference} · since ${formatDay(candidate.since)}`;
}

/**
 * What an approval did, for the toast.
 *
 * @example
 * approvalText(items); // "Applied to 2 requests; 1 was no longer due"
 */
export function approvalText(items: readonly HotelIntakeRetentionApplied[]): string {
  const applied = items.filter((item) => item.outcome === "applied").length;
  const skipped = items.length - applied;
  const done = `Applied to ${plural(applied, "request", "requests")}`;
  return skipped === 0
    ? done
    : `${done}; ${skipped} ${skipped === 1 ? "was" : "were"} no longer due`;
}
