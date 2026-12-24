import { indiaDay } from "./dates";
import type { VendorAssignmentStatus } from "./schemas/vendor-options";

/*
 * The vendors of a wedding taken together by what they are for (D-330, D-333): a family chooses one of those it was
 * sent for the same work, so whether it still has to answer is a question about the work, not about one vendor.
 */

/** What a vendor was offered for: one kind of work, of one function or of the whole wedding. */
export interface VendorWork {
  readonly category: { readonly id: string };
  readonly function: { readonly id: string } | null;
}

/**
 * The same text for two vendors offered for the same work.
 *
 * @example
 * vendorWorkKey(photographer) === vendorWorkKey(another); // both for the whole wedding's photographs
 */
export function vendorWorkKey({ category, function: event }: VendorWork): string {
  return `${category.id}/${event?.id ?? ""}`;
}

/** Where a vendor stands on the work it was offered for. */
export interface VendorStanding extends VendorWork {
  readonly status: VendorAssignmentStatus;
}

/** What says whether a family still has to answer about a vendor. */
export interface VendorAsked extends VendorStanding {
  readonly presentedAt: string | null;
  readonly remindedAt: string | null;
}

const OPEN: readonly VendorAssignmentStatus[] = ["option", "shortlisted"];
const GONE: readonly VendorAssignmentStatus[] = ["cancelled", "declined"];

/**
 * The vendors a family was sent and has still to choose from: those it has not turned down, for a work none is
 * chosen for yet.
 *
 * @example
 * vendorsUndecided(options).length; // 3
 */
export function vendorsUndecided<T extends VendorAsked>(options: readonly T[]): T[] {
  const settled = new Set(
    options
      .filter(({ status }) => !OPEN.includes(status) && !GONE.includes(status))
      .map(vendorWorkKey),
  );
  return options.filter(
    (option) =>
      option.presentedAt !== null &&
      OPEN.includes(option.status) &&
      !settled.has(vendorWorkKey(option)),
  );
}

/**
 * Those of them AMPM may remind the family of now: once a day at most, and never on the day it was sent (as for an
 * approval, D-318).
 *
 * @example
 * vendorsToRemindOf(options, new Date()).length > 0; // whether "Remind them" does anything
 */
export function vendorsToRemindOf<T extends VendorAsked>(options: readonly T[], now: Date): T[] {
  const today = indiaDay(now);
  return vendorsUndecided(options).filter(({ presentedAt, remindedAt }) => {
    const last = remindedAt ?? presentedAt;
    return last !== null && indiaDay(new Date(last)) < today;
  });
}

/** One vendor of a work nobody signed for: the one that was chosen, or the first of those to choose from. */
export interface UnconfirmedOption<T> {
  readonly option: T;
  readonly isChosen: boolean;
}

/**
 * The work of a wedding that nobody has signed for: each vendor the family chose and whose contract is not signed,
 * and each kind of work with vendors to choose from and none chosen, once, by the first of them.
 *
 * @example
 * unconfirmedWorks(options).filter(({ isChosen }) => !isChosen).length; // the work nobody is chosen for
 */
export function unconfirmedWorks<T extends VendorStanding>(
  options: readonly T[],
): UnconfirmedOption<T>[] {
  const works = new Map<string, T[]>();
  for (const option of options.filter(({ status }) => !GONE.includes(status))) {
    const key = vendorWorkKey(option);
    works.set(key, [...(works.get(key) ?? []), option]);
  }
  return [...works.values()].flatMap((offered): UnconfirmedOption<T>[] => {
    const chosen = offered.filter(({ status }) => !OPEN.includes(status));
    if (chosen.length === 0)
      return offered.slice(0, 1).map((option) => ({ option, isChosen: false }));
    return chosen
      .filter(({ status }) => status === "selected")
      .map((option) => ({ option, isChosen: true }));
  });
}
