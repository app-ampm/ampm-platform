import type { HotelMergeVerifyGroup, MergeWrites } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";
import type { ChangeLogRow } from "./hotel-info-request-merge.repository.js";

/*
 * The merge's change log (D-198; plan §4.6 Apply 7, §6.1): one row per value a merge decided, with the
 * values before and after, the Hotel team's history of the hotel's form merges and a manual way to revert.
 * Pure. A client field written from a revision with a No to 7.5 carries the reviewer's override reason.
 */

/** What every row of one merge shares. */
export interface ChangeLogContext {
  readonly requestId: string;
  readonly revision: number;
  readonly hotelId: string;
  readonly appliedBy: string;
  /** The override reason, when the merge wrote client fields past a No to 7.5. */
  readonly overrideReason: string | null;
}

/**
 * The merge's results the log names: each contact's and each room's or venue's id (by item key), each
 * adopted file's document, each group.
 */
export interface ChangeLogResults {
  readonly contactIds: ReadonlyMap<string, string>;
  readonly rowIds: ReadonlyMap<string, string>;
  readonly documentIds: ReadonlyMap<string, string>;
  readonly verifications: readonly { readonly group: HotelMergeVerifyGroup; readonly id: string }[];
}

/** A plain value as Prisma writes JSON; null for none. */
function toJson(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return value;
  if (Array.isArray(value)) return value.map((entry: unknown) => toJson(entry));
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, toJson(entry)]));
  }
  return null;
}

/** A value as the log keeps it: JSON, or a JSON null. */
function json(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return toJson(value) ?? Prisma.JsonNull;
}

type Base = Pick<ChangeLogRow, "requestId" | "revision" | "hotelId" | "appliedBy">;

function fieldRows(base: Base, context: ChangeLogContext, writes: MergeWrites): ChangeLogRow[] {
  return writes.fieldChanges.map((change) => ({
    ...base,
    entityType: "hotel",
    entityId: context.hotelId,
    field: change.field,
    decision: change.decision,
    beforeJson: json(change.before),
    afterJson: json(change.after),
    overrideReason:
      change.audience === "client" && change.decision !== "keep" ? context.overrideReason : null,
  }));
}

function contactRows(base: Base, writes: MergeWrites, results: ChangeLogResults): ChangeLogRow[] {
  return writes.contacts.map((write) => ({
    ...base,
    entityType: "contact",
    entityId: results.contactIds.get(write.itemKey) ?? null,
    field: write.makePrimary ? "contact_primary" : "contact",
    decision: write.decision,
    beforeJson: json(write.before),
    afterJson: json(write.values),
    overrideReason: null,
  }));
}

function fileRows(base: Base, writes: MergeWrites, results: ChangeLogResults): ChangeLogRow[] {
  return writes.files.map((file) => ({
    ...base,
    entityType: "document",
    entityId: results.documentIds.get(file.fileId) ?? null,
    field: file.slot,
    decision: file.isAdopted ? "adopt" : "decline",
    beforeJson: json(null),
    afterJson: json({ fileId: file.fileId }),
    overrideReason: null,
  }));
}

function rowRows(base: Base, writes: MergeWrites, results: ChangeLogResults): ChangeLogRow[] {
  return writes.rows.map((write) => ({
    ...base,
    entityType: write.kind,
    entityId: results.rowIds.get(write.itemKey) ?? null,
    field: write.kind,
    decision: write.decision,
    beforeJson: json(write.before),
    afterJson: json(write.values),
    overrideReason: null,
  }));
}

function photoRows(base: Base, writes: MergeWrites): ChangeLogRow[] {
  return writes.photos.map((photo) => ({
    ...base,
    entityType: "photo",
    entityId: photo.mediaId,
    field: photo.purpose,
    decision: photo.isAdopted ? "adopt" : "decline",
    beforeJson: json(null),
    afterJson: json({
      fileId: photo.fileId,
      subject: photo.subject,
      showToClients: photo.showToClients,
    }),
    overrideReason: null,
  }));
}

function verificationRows(base: Base, results: ChangeLogResults): ChangeLogRow[] {
  return results.verifications.map((entry) => ({
    ...base,
    entityType: "verification",
    entityId: entry.id,
    field: entry.group,
    decision: "record",
    beforeJson: json(null),
    afterJson: json({ source: "hotel_form" }),
    overrideReason: null,
  }));
}

/**
 * The change log rows of a merge.
 *
 * @example
 * await merges.addChanges(changeLogRows(context, writes, results), tx);
 */
export function changeLogRows(
  context: ChangeLogContext,
  writes: MergeWrites,
  results: ChangeLogResults,
): ChangeLogRow[] {
  const base: Base = {
    requestId: context.requestId,
    revision: context.revision,
    hotelId: context.hotelId,
    appliedBy: context.appliedBy,
  };
  return [
    ...fieldRows(base, context, writes),
    ...contactRows(base, writes, results),
    ...rowRows(base, writes, results),
    ...fileRows(base, writes, results),
    ...photoRows(base, writes),
    ...verificationRows(base, results),
  ];
}
