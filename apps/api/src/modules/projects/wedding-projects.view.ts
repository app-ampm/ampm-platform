import {
  MONEY_CHANGES,
  type WeddingProjectStaffView,
  type WeddingProjectSummary,
} from "@ampm/core";
import { budgetReach, type PolicyPrincipal } from "@ampm/policy";

import { isoDay } from "../../db/stored-times.js";
import type { WeddingRow, WeddingSummaryRow } from "./wedding-projects.repository.js";

/** How many of its large changes wait for somebody, of those the reader may read: money is for who reads it all. */
function changesToLookAt({ id, changes }: WeddingSummaryRow, reader: PolicyPrincipal): number {
  if (changes.length === 0) return 0;
  const readsMoney = budgetReach(reader, "read", id).all;
  return changes.filter(({ kind }) => readsMoney || !MONEY_CHANGES.has(kind)).length;
}

/** One row of the weddings list (TW-30), as this reader sees it. */
export function toWeddingSummary(
  row: WeddingSummaryRow,
  reader: PolicyPrincipal,
): WeddingProjectSummary {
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
    changesToLookAt: changesToLookAt(row, reader),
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
  { showNotes, reader }: { readonly showNotes: boolean; readonly reader: PolicyPrincipal },
): WeddingProjectStaffView {
  return {
    ...toWeddingSummary(row, reader),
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
