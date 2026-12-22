import type { WeddingProjectStaffView, WeddingProjectSummary } from "@ampm/core";

import type { WeddingRow, WeddingSummaryRow } from "./wedding-projects.repository.js";

/** A stored day as the wire carries it. */
export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** A day off the wire as it is stored: midnight UTC. */
export const storedDay = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** One row of the weddings list (TW-30). */
export function toWeddingSummary(row: WeddingSummaryRow): WeddingProjectSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    status: row.status,
    account: row.account,
    dateFrom: isoDay(row.dateFrom),
    dateTo: isoDay(row.dateTo),
    datesTentative: row.datesTentative,
    destination: row.destination,
    projectLead: row.projectLead,
  };
}

/** One wedding for staff (TW-32); the internal notes only for a reader who may see them. */
export function toWeddingStaffView(
  row: WeddingRow,
  { showNotes }: { readonly showNotes: boolean },
): WeddingProjectStaffView {
  return {
    ...toWeddingSummary(row),
    primaryHotel: row.primaryHotel,
    guestEstimate: row.guestEstimate,
    guestEstimateConfirmed: row.guestEstimateConfirmed,
    timezone: row.timezone,
    currency: row.currency,
    primaryServiceAgreementId: row.primaryServiceAgreementId,
    ...(showNotes ? { internalNotes: row.internalNotes } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
