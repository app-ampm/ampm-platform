import {
  vendorDecision,
  type ClientVendorOption,
  type ClientVendorStanding,
  type VendorAssignmentStatus,
  type VendorContact,
  type VendorOptionDays,
  type VendorOptionItem,
  type VendorWedding,
} from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { VendorOptionRow, VendorWeddingRow } from "./vendor-options.repository.js";

/*
 * A vendor on a wedding as each side reads it (AC-08.1 to AC-08.5, D-330). The return types are the strict models of
 * @ampm/core, so what a reader may not see is absent, never null.
 */

type Placed = Pick<VendorOptionRow, "weddingFunction"> & {
  readonly project: { readonly dateFrom: Date; readonly dateTo: Date };
};

/** The day of the function a vendor is for, or the days of the whole wedding. */
export function daysOf({ weddingFunction, project }: Placed): {
  readonly from: string;
  readonly to: string;
} {
  if (weddingFunction) {
    const day = isoDay(weddingFunction.functionDate);
    return { from: day, to: day };
  }
  return { from: isoDay(project.dateFrom), to: isoDay(project.dateTo) };
}

/** The function a vendor is for, by name and day; null for the whole wedding. */
export function functionOf({
  weddingFunction,
}: {
  readonly weddingFunction: {
    readonly id: string;
    readonly name: string;
    readonly functionDate: Date;
  } | null;
}) {
  if (!weddingFunction) return null;
  const { id, name, functionDate } = weddingFunction;
  return { id, name, functionDate: isoDay(functionDate) };
}

/** The family's last answer, as both sides read it; null while they have said nothing. */
function answerOf(row: VendorOptionRow) {
  const { clientDecision, clientDecisionAt, clientDecisionComment, decider, recorder } = row;
  if (clientDecision === "none" || !clientDecisionAt || !decider) return null;
  return {
    answer: {
      decision: vendorDecision.parse(clientDecision),
      comment: clientDecisionComment,
      decidedBy: decider,
      decidedAt: clientDecisionAt.toISOString(),
    },
    recorder,
  };
}

/** AMPM's pick is one of those that can still be the wedding's. */
const isPicked = ({ isPick, status }: VendorOptionRow): boolean =>
  isPick && status !== "declined" && status !== "cancelled";

/** What goes with an option for its reader. */
export interface OptionExtras {
  readonly coverUrl: string | null;
  /** Undefined for who may not read when a vendor is free. */
  readonly days: VendorOptionDays | undefined;
  readonly isAwaitingReply: boolean;
}

/** One option for the team. */
export function toVendorOption(
  row: VendorOptionRow,
  { coverUrl, days, isAwaitingReply }: OptionExtras,
): VendorOptionItem {
  const { id, status, baseCity, name } = row.vendor;
  const said = answerOf(row);
  const option = {
    id: row.id,
    vendor: { id, name, status, baseCity, coverUrl },
    category: row.category,
    function: functionOf(row),
    scopeText: row.scopeText,
    status: row.status,
    presentedAt: row.presentedAt?.toISOString() ?? null,
    remindedAt: row.remindedAt?.toISOString() ?? null,
    isAwaitingReply,
    answer: said && {
      ...said.answer,
      recordedBy: said.recorder,
      evidenceDocumentId: row.clientDecisionEvidenceId,
    },
    isPick: isPicked(row),
    isContactShared: row.shareContact,
    cancelReason: row.cancelReason,
    internalNotes: row.internalNotes,
    updatedAt: row.updatedAt.toISOString(),
  };
  return days ? { ...option, days } : option;
}

/** Where AMPM stands with it behind the scenes stays the team's: a booked vendor is booked. */
const STANDING: Readonly<Record<VendorAssignmentStatus, ClientVendorStanding>> = {
  option: "open",
  shortlisted: "open",
  selected: "chosen",
  contracted: "booked",
  delivering: "booked",
  completed: "booked",
  cancelled: "withdrawn",
  declined: "declined",
};

/** What goes with an option for the family reading it. */
export interface ClientOptionExtras {
  readonly coverUrl: string | null;
  readonly mayDecide: boolean;
  /** Whom to ring there; undefined unless AMPM shared it with this family. */
  readonly contact: VendorContact | undefined;
}

/** One option for the family it was sent to; null for one they were never shown. */
export function toClientVendorOption(
  row: VendorOptionRow,
  { coverUrl, mayDecide, contact }: ClientOptionExtras,
): ClientVendorOption | null {
  if (row.presentedAt === null || row.scopeText === null) return null;
  const { id, name, baseCity, serviceArea, descriptionClient: description } = row.vendor;
  const standing = STANDING[row.status];
  const said = answerOf(row);
  const option = {
    id: row.id,
    vendor: { id, name, baseCity, serviceArea, description, coverUrl },
    category: row.category,
    function: functionOf(row),
    scopeText: row.scopeText,
    presentedAt: row.presentedAt.toISOString(),
    standing,
    isPick: isPicked(row),
    answer: said && { ...said.answer, recordedByAmpm: said.recorder !== null },
    canDecide: mayDecide && standing === "open",
  };
  return contact ? { ...option, contact } : option;
}

export function toVendorWedding(row: VendorWeddingRow): VendorWedding {
  const { id, name } = row.project;
  return {
    id: row.id,
    wedding: { id, name },
    category: row.category,
    function: functionOf(row),
    ...daysOf(row),
    status: row.status,
    isPresented: row.presentedAt !== null,
  };
}
