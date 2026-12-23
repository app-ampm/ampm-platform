import {
  vendorAvailabilityCreateRequest,
  type VendorAvailabilityCreateRequest,
  type VendorAvailabilityStatus,
  type VendorAvailabilityUpdateRequest,
  type VendorAvailabilityWindow,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { faultsOf } from "./vendor-faults";

/* What the sheet for a vendor's days holds, checks and sends (TW-61, D-329). No fetching, no rendering. */

export type DaysTarget = VendorAvailabilityWindow | "new";

export interface DaysDraft {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly status: VendorAvailabilityStatus | null;
  readonly source: string;
  readonly note: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const DAYS_LABELS = {
  dateFrom: "First day",
  dateTo: "Last day",
  status: "What they said",
  source: "Who said so",
  note: "Note",
} as const;
export type DaysField = keyof typeof DAYS_LABELS;
export const DAYS_FIELD_ORDER = Object.keys(DAYS_LABELS) as readonly DaysField[];
export type DaysErrors = Readonly<Record<DaysField, string | undefined>>;

const BLANK: DaysDraft = { dateFrom: "", dateTo: "", status: null, source: "", note: "" };

export function draftFromDays(target: DaysTarget | null): DaysDraft {
  if (target === null || target === "new") return BLANK;
  const { dateFrom, dateTo, status, source, note } = target;
  return { dateFrom, dateTo, status, source: source ?? "", note: note ?? "" };
}

const requestFrom = ({ dateFrom, dateTo, status, source, note }: DaysDraft) => ({
  dateFrom,
  dateTo: dateTo || dateFrom,
  status,
  source: textOrNull(withoutNul(source)),
  note: textOrNull(withoutNul(note)),
});

/** What would be wrong with sending it. One day alone needs no last day. */
export function checkDays(draft: DaysDraft): DaysErrors {
  const checked = vendorAvailabilityCreateRequest.safeParse(requestFrom(draft));
  const faults = checked.success ? {} : faultsOf(checked.error.issues);
  return {
    dateFrom: faults["dateFrom"] ? "Choose the first day" : undefined,
    dateTo: faults["dateFrom"] ? undefined : faults["dateTo"],
    status: draft.status === null ? "Choose what they said" : undefined,
    source: faults["source"],
    note: faults["note"],
  };
}

/** What new days send, or null while the draft would be refused. */
export function daysBody(draft: DaysDraft): VendorAvailabilityCreateRequest | null {
  const checked = vendorAvailabilityCreateRequest.safeParse(requestFrom(draft));
  return checked.success ? checked.data : null;
}

/** The changed part of days already written down; empty when nothing changed. */
export function daysChanges(
  draft: DaysDraft,
  window: VendorAvailabilityWindow,
): VendorAvailabilityUpdateRequest {
  const next = daysBody(draft);
  const opened = daysBody(draftFromDays(window));
  return next && opened ? changedEntries(next, opened) : {};
}
