import type { LeadUpdateRequest } from "@ampm/core";

import type { LeadRow } from "./lead-row.js";
import type { LeadUpdatePatch } from "./leads.repository.js";

/** Whether an edit gives the lead another mobile or email than the one a code confirmed (D-442). */
function changesContact(request: LeadUpdateRequest, current: LeadRow): boolean {
  const { email = current.email, phone = current.phone } = request;
  return email !== current.email || phone !== current.phone;
}

/** The columns an edit changes; what it leaves out stays as it is. */
export function buildLeadPatch(request: LeadUpdateRequest, current: LeadRow): LeadUpdatePatch {
  const patch: LeadUpdatePatch = {};
  if (changesContact(request, current)) {
    patch.contactConfirmedAt = null;
    patch.contactConfirmedBy = null;
  }
  if (request.name !== undefined) patch.name = request.name;
  if (request.email !== undefined) patch.email = request.email;
  if (request.phone !== undefined) patch.phone = request.phone;
  if (request.contactPreference !== undefined) patch.contactPreference = request.contactPreference;
  if (request.tentativeDateFrom !== undefined)
    patch.tentativeDateFrom = toDate(request.tentativeDateFrom);
  if (request.tentativeDateTo !== undefined)
    patch.tentativeDateTo = toDate(request.tentativeDateTo);
  if (request.destinationId !== undefined) patch.destinationId = request.destinationId;
  if (request.destinationText !== undefined) patch.destinationText = request.destinationText;
  if (request.guestEstimate !== undefined) patch.guestEstimate = request.guestEstimate;
  if (request.requirements !== undefined) patch.requirements = request.requirements;
  if (request.status !== undefined) patch.status = request.status;
  if (request.ownerUserId !== undefined) patch.ownerUserId = request.ownerUserId;
  if (request.closedReason !== undefined) patch.closedReason = request.closedReason;
  if (request.status === "closed") patch.closedAt = new Date();
  return patch;
}

/** A day from a form as the database keeps it. */
export function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

/** The effective value of a date field after a patch: the request's when present, else the current row's. */
export function mergedDate(patched: string | null | undefined, current: Date | null): Date | null {
  if (patched === undefined) return current;
  return patched ? new Date(patched) : null;
}
