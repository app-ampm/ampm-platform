import {
  isIsoDate,
  weddingDetailsRequest,
  type ContactPreference,
  type WeddingDetailsRequest,
  type WeddingDetailsView,
} from "@ampm/core";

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

export interface WeddingErrors {
  readonly dateFrom?: string | undefined;
  readonly dateTo?: string | undefined;
}

const DATE_MESSAGE = "Enter a real date, YYYY-MM-DD, or leave it blank.";

/**
 * The inline errors for the optional dates: a typed date must be a real one, a last date needs a first,
 * and the last may not come before the first. Empty fields are fine (the dates are tentative).
 */
export function weddingErrors(draft: WeddingDraft): WeddingErrors {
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
  return {};
}
