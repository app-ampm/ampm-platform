import type { VendorDeliverable, VendorDelivery } from "@ampm/core";

import { clockTime, isoDay, storedDay, storedTime } from "../../db/stored-times.js";
import type { VendorOptionRow } from "../vendors/options/vendor-options.repository.js";
import { functionOf } from "../vendors/options/vendor-options.view.js";
import type { DeliverableData, DeliverableRow } from "./vendor-deliverables.repository.js";

/* What a vendor brings, as the team reads it (TW-63, D-335). No client model has any of it. */

/** A deliverable as it is sent and audited, its day and its time as text. */
export interface DeliverableTerms {
  readonly title: string;
  readonly functionId: string | null;
  readonly dueDate: string | null;
  readonly dueTime: string | null;
  readonly notes: string | null;
}

/** Who did something and when; null while nobody has. */
function doneBy(at: Date | null, by: { readonly id: string; readonly name: string } | null) {
  return at && by ? { at: at.toISOString(), by } : null;
}

export const termsOf = (row: DeliverableRow): DeliverableTerms => ({
  title: row.title,
  functionId: row.functionId,
  dueDate: row.dueDate && isoDay(row.dueDate),
  dueTime: row.dueTime && clockTime(row.dueTime),
  notes: row.notes,
});

export const toStored = ({ dueDate, dueTime, ...rest }: DeliverableTerms): DeliverableData => ({
  ...rest,
  dueDate: dueDate === null ? null : storedDay(dueDate),
  dueTime: dueTime === null ? null : storedTime(dueTime),
});

function toDeliverable(row: DeliverableRow): VendorDeliverable {
  const { title, dueDate, dueTime, notes } = termsOf(row);
  return {
    id: row.id,
    title,
    function: functionOf(row),
    dueDate,
    dueTime,
    status: row.status,
    notes,
    delivered: doneBy(row.deliveredAt, row.receiver),
    accepted: doneBy(row.acceptedAt, row.accepter),
    toPutRight: row.toPutRight,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const toDelivery = (
  rows: readonly DeliverableRow[],
  { completionConfirmedAt, finisher }: VendorOptionRow,
): VendorDelivery => ({
  items: rows.map(toDeliverable),
  finished: doneBy(completionConfirmedAt, finisher),
});
