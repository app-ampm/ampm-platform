import {
  hotelIntakeContributorCorrection,
  hotelIntakeContributorMask,
  isAppError,
  type HotelIntakeContributor,
  type HotelIntakeContributorCorrection,
  type HotelIntakeContributorMasked,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/*
 * The words of the Hotel contributors page (Slice 14d, D-201): where someone stands, the row's spoken
 * summary, the export's file name, the correction a draft makes and what clearing took away.
 */

/**
 * Where a contributor stands: masked for good; asked to be removed, which only masking answers, so it shows
 * even once they are off the request; removed from the request; or on it.
 */
export type ContributorState = "masked" | "asked" | "removed" | "active";

export function contributorState(contributor: HotelIntakeContributor): ContributorState {
  if (contributor.maskedAt) return "masked";
  if (contributor.removalRequestedAt) return "asked";
  if (contributor.removedAt) return "removed";
  return "active";
}

const STATE_LABEL: Record<ContributorState, string> = {
  masked: "Cleared",
  asked: "Asked to be removed",
  removed: "Taken off",
  active: "On the form",
};

const STATE_TONE: Record<ContributorState, StatusTone> = {
  masked: "neutral",
  asked: "danger",
  removed: "neutral",
  active: "info",
};

export function contributorStateLabel(state: ContributorState): string {
  return STATE_LABEL[state];
}

export function contributorStateTone(state: ContributorState): StatusTone {
  return STATE_TONE[state];
}

/** What stands for the name once someone's details are cleared. */
export const MASKED_NAME = "Details cleared";

/** The name to show: the record's, or what masking left. */
export function contributorName(contributor: HotelIntakeContributor): string {
  return contributor.maskedAt ? MASKED_NAME : contributor.fullName;
}

/** The form someone filled in, by its number; a test one says so. */
export function requestName(
  contributor: Pick<HotelIntakeContributor, "reference" | "isTest">,
): string {
  return contributor.isTest ? `${contributor.reference}, a test` : contributor.reference;
}

/**
 * A contributor's row read as one phrase.
 *
 * @example
 * contributorSummary(row); // "Asha Rao, Front office manager, Hotel Lake View, HIR-0042, On the form"
 */
export function contributorSummary(contributor: HotelIntakeContributor): string {
  const parts = [contributorName(contributor), contributor.designation, contributor.hotelName];
  return [...parts.filter((part) => part !== ""), contributor.reference]
    .concat(contributorStateLabel(contributorState(contributor)))
    .join(", ");
}

/**
 * The export's file name: the request's reference and the day, never the person's name.
 *
 * @example
 * contributorExportFilename("HIR-0042", "2026-12-16T09:00:00Z"); // "hotel-contributor-HIR-0042-2026-12-16.json"
 */
export function contributorExportFilename(reference: string, exportedAt: string): string {
  return `hotel-contributor-${reference}-${exportedAt.slice(0, 10)}.json`;
}

/** A correction's draft: the three fields as typed. */
export interface CorrectionDraft {
  readonly fullName: string;
  readonly designation: string;
  readonly phone: string;
}

export function correctionDraftOf(contributor: HotelIntakeContributor): CorrectionDraft {
  const { fullName, designation, phone } = contributor;
  return { fullName, designation, phone };
}

/**
 * The correction a draft makes: only the fields it changed, trimmed; null when it changes nothing.
 *
 * @example
 * correctionOf(row, { ...correctionDraftOf(row), designation: "General manager" }); // { designation: "General manager" }
 */
export function correctionOf(
  contributor: HotelIntakeContributor,
  draft: CorrectionDraft,
): HotelIntakeContributorCorrection | null {
  const body: { fullName?: string; designation?: string; phone?: string } = {};
  for (const key of ["fullName", "designation", "phone"] as const) {
    const value = draft[key].trim();
    if (value !== contributor[key]) body[key] = value;
  }
  return Object.keys(body).length === 0 ? null : body;
}

/** What is wrong with a mask's reason, in the contract's words; undefined when it may go. */
export function maskReasonError(reason: string): string | undefined {
  const parsed = hotelIntakeContributorMask.safeParse({ reason: reason.trim() });
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/**
 * What masking cleared besides the person, for the toast.
 *
 * @example
 * maskedText(masked.cleared); // "Cleared 2 codes, 1 consent, 0 corrections and 3 changes"
 */
export function maskedText(cleared: HotelIntakeContributorMasked["cleared"]): string {
  return (
    `Cleared ${plural(cleared.challenges, "code", "codes")}, ` +
    `${plural(cleared.consents, "consent", "consents")}, ` +
    `${plural(cleared.corrections, "correction", "corrections")} and ` +
    `${plural(cleared.changes, "change", "changes")}`
  );
}

/** A correction's errors, by field. */
export type CorrectionErrors = Partial<Record<keyof CorrectionDraft, string>>;

const isDraftField = (key: unknown): key is keyof CorrectionDraft =>
  key === "fullName" || key === "designation" || key === "phone";

/**
 * What is wrong with a correction, by field, in the contract's words; the whole-body rule (change at
 * least one) under `form`.
 *
 * @example
 * correctionErrors({ phone: "98" }); // { errors: { phone: "Enter the mobile with its country code" } }
 */
export function correctionErrors(body: HotelIntakeContributorCorrection): {
  readonly errors: CorrectionErrors;
  readonly form?: string;
} {
  const parsed = hotelIntakeContributorCorrection.safeParse(body);
  if (parsed.success) return { errors: {} };
  const errors: CorrectionErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0];
    if (isDraftField(key)) errors[key] ??= issue.message;
  }
  const form = Object.keys(errors).length === 0 ? parsed.error.issues[0]?.message : undefined;
  return form ? { errors, form } : { errors };
}

/** A refused write's message: the API's own, or the fallback for an error that is not the API's. */
export function refusalMessage(error: unknown, fallback: string): string {
  return isAppError(error) ? error.message : fallback;
}
