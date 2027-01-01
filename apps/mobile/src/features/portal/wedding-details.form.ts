import {
  isIsoDate,
  passedWeddingDate,
  weddingDetailsRequest,
  type ContactPreference,
  type WeddingDetailsRequest,
  type WeddingDetailsView,
} from "@ampm/core";

import { DAY_PASSED_MESSAGE } from "../consultancy/new-request.form";

/** What the client has typed into the "Your wedding" step (D-218), before it becomes a request. */
export interface WeddingDraft {
  readonly brideName: string;
  readonly groomName: string;
  readonly preferredLocations: string;
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly contactPreference: ContactPreference | "";
}

/** The step's starting draft: what the account (or its enquiry) already holds. */
export function draftOf(view: WeddingDetailsView | undefined): WeddingDraft {
  return {
    brideName: view?.brideName ?? "",
    groomName: view?.groomName ?? "",
    preferredLocations: view?.preferredLocations ?? "",
    dateFrom: view?.tentativeDateFrom ?? "",
    dateTo: view?.tentativeDateTo ?? "",
    contactPreference: view?.contactPreference ?? "",
  };
}

const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());

/** The request the draft makes, or null while it is not yet a valid one. */
export function toWeddingRequest(draft: WeddingDraft): WeddingDetailsRequest | null {
  const parsed = weddingDetailsRequest.safeParse({
    brideName: draft.brideName,
    groomName: draft.groomName,
    preferredLocations: draft.preferredLocations,
    tentativeDateFrom: orNull(draft.dateFrom),
    tentativeDateTo: orNull(draft.dateTo),
    contactPreference: draft.contactPreference === "" ? undefined : draft.contactPreference,
  });
  return parsed.success ? parsed.data : null;
}

/**
 * What the step still needs, as one line under the form, or null once it can be sent: the button waits
 * for these, so it says so (D-250).
 *
 * @example
 * stillNeeded(draft); // "Still needed: where you'd like to marry, the best way to reach you."
 */
export function stillNeeded(draft: WeddingDraft): string | null {
  const missing = [
    draft.brideName.trim() === "" ? "the bride’s name" : null,
    draft.groomName.trim() === "" ? "the groom’s name" : null,
    draft.preferredLocations.trim() === "" ? "where you'd like to marry" : null,
    draft.contactPreference === "" ? "the best way to reach you" : null,
  ].filter((part) => part !== null);
  return missing.length > 0 ? `Still needed: ${missing.join(", ")}.` : null;
}

export interface WeddingErrors {
  readonly dateFrom?: string | undefined;
  readonly dateTo?: string | undefined;
}

const DATE_MESSAGE = "Enter a whole date, like 12 February 2027, or leave it blank.";

/**
 * The inline errors for the optional dates: a typed date must be a real one, a last date needs a first,
 * the last may not come before the first, and a day entered now is today or later (D-268). Empty fields
 * are fine (the dates are tentative), and so are dates left as `held`, which may have passed since.
 */
export function weddingErrors(
  draft: WeddingDraft,
  held: WeddingDraft = draftOf(undefined),
): WeddingErrors {
  const from = draft.dateFrom.trim();
  const to = draft.dateTo.trim();
  const fromBad = from !== "" && !isIsoDate(from);
  const toBad = to !== "" && !isIsoDate(to);
  if (fromBad || toBad) {
    return {
      dateFrom: fromBad ? DATE_MESSAGE : undefined,
      dateTo: toBad ? DATE_MESSAGE : undefined,
    };
  }
  if (to !== "" && from === "") return { dateFrom: "Give the first date too." };
  if (from !== "" && to !== "" && to < from)
    return { dateTo: "The last date is before the first." };
  const isHeld = from === held.dateFrom && to === held.dateTo;
  const passed = isHeld
    ? null
    : passedWeddingDate({ tentativeDateFrom: from, tentativeDateTo: to }, new Date());
  if (passed === null) return {};
  return { [passed === "tentativeDateFrom" ? "dateFrom" : "dateTo"]: DAY_PASSED_MESSAGE };
}
