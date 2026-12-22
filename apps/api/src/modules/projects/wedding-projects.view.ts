import type { WeddingProjectStaffView, WeddingProjectSummary } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { WeddingRow, WeddingSummaryRow } from "./wedding-projects.repository.js";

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

/** What a hold keeps, for the team; null when the wedding is not on hold (the table's CHECK). */
function toHold(row: WeddingRow): WeddingProjectStaffView["hold"] {
  const { onHoldReason: reason, onHoldClientMessage: clientMessage, statusBeforeHold } = row;
  if (reason === null || statusBeforeHold === null) return null;
  return { reason, clientMessage, statusBefore: statusBeforeHold };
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
    hold: toHold(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
