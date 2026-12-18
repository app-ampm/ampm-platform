import {
  verificationBulkCreateRequest,
  type HotelVerificationFieldGroup,
  type HotelVerificationSource,
  type VerificationBulkCreateRequest,
} from "@ampm/core";

import { textOrNull } from "./hotel-form-fields";
import { FIELD_GROUPS } from "./verification-queue.format";

/** The record sheet's draft: the groups ticked, how they were checked, and a note for all of them. */
export interface RecordVerificationsDraft {
  readonly groups: readonly HotelVerificationFieldGroup[];
  readonly source: HotelVerificationSource;
  readonly notes: string;
}

export function emptyRecordDraft(
  groups: readonly HotelVerificationFieldGroup[],
): RecordVerificationsDraft {
  return { groups, source: "phone", notes: "" };
}

/** Ticks or unticks a group, keeping the groups in their usual order. */
export function toggleGroup(
  draft: RecordVerificationsDraft,
  group: HotelVerificationFieldGroup,
): RecordVerificationsDraft {
  const on = new Set(draft.groups);
  if (on.has(group)) on.delete(group);
  else on.add(group);
  return { ...draft, groups: FIELD_GROUPS.filter((g) => on.has(g)) };
}

/**
 * The bulk record's body, or the reason it cannot be sent. Dated today by the server.
 *
 * @example
 * buildRecordVerifications(emptyRecordDraft([])); // { error: "Choose at least one field group" }
 */
export function buildRecordVerifications(
  draft: RecordVerificationsDraft,
): { body: VerificationBulkCreateRequest } | { error: string } {
  if (draft.groups.length === 0) return { error: "Choose at least one field group" };
  const parsed = verificationBulkCreateRequest.safeParse({
    fieldGroups: draft.groups,
    source: draft.source,
    notes: textOrNull(draft.notes),
  });
  return parsed.success ? { body: parsed.data } : { error: "Check the note and try again" };
}

/** "Profile and Rooms recorded" for the toast. */
export function recordedTitle(count: number): string {
  return count === 1 ? "1 check recorded" : `${count} checks recorded`;
}
