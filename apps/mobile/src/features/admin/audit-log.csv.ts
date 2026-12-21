import type { AuditActionName, AuditActorType, AuditEventView } from "@ampm/core";

import { csvText } from "./csv";

/*
 * The filtered audit events as a CSV snapshot (a header row + one row per event). The timestamp is the
 * raw ISO `occurredAt` (precise and unambiguous for a record). The action and the actor keep the words the
 * file has always had, whatever the page calls them: people sort and filter saved files by them.
 * Fields are escaped by `csvText` (RFC-4180, formulas kept as text). No fetching.
 */

const ACTION_WORD: Record<AuditActionName, string> = {
  create: "Create",
  update: "Update",
  delete: "Delete",
  approve: "Approve",
  share: "Share",
  export: "Export",
  restricted_read: "Restricted read",
};

const ACTOR_WORD: Record<AuditActorType, string> = {
  user: "Staff",
  guest_token: "Guest",
  system: "System",
};

const HEADERS = [
  "When (UTC)",
  "Action",
  "Actor",
  "Entity type",
  "Entity ID",
  "IP address",
  "Request ID",
] as const;

function csvRow(event: AuditEventView): readonly string[] {
  return [
    event.occurredAt,
    ACTION_WORD[event.action],
    ACTOR_WORD[event.actorType],
    event.entityType,
    event.entityId,
    event.ipAddress ?? "",
    event.requestId ?? "",
  ];
}

/** The events as CSV text (CRLF line endings, a header row), ready to download. */
export function auditCsv(rows: readonly AuditEventView[]): string {
  return csvText([HEADERS, ...rows.map(csvRow)]);
}
