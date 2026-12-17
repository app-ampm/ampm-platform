import {
  isoDateTime,
  subscriptionStatus,
  type SubscriptionHistoryEntry,
  type SubscriptionHistoryKind,
  type SubscriptionStatus,
} from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import type { SubscriptionHistoryRow } from "./subscription-history.repository.js";

/** A field of an audit row's JSON object, or undefined. */
function field(json: Prisma.JsonValue, key: string): unknown {
  return json !== null && typeof json === "object" && !Array.isArray(json) ? json[key] : undefined;
}

function statusOf(json: Prisma.JsonValue): SubscriptionStatus | null {
  const parsed = subscriptionStatus.safeParse(field(json, "status"));
  return parsed.success ? parsed.data : null;
}

function textOf(json: Prisma.JsonValue, key: string): string | null {
  const value = field(json, key);
  return typeof value === "string" ? value : null;
}

function kindOf(
  row: SubscriptionHistoryRow,
  from: SubscriptionStatus | null,
): SubscriptionHistoryKind {
  if (row.action === "create") return "created";
  if (textOf(row.afterJson, "endsAt") !== null) return "extended";
  const to = statusOf(row.afterJson);
  return to !== null && to !== from ? "status" : "other";
}

/**
 * One history entry from a subscription's audit row (D-216): who (a staff member by name, else the
 * System or the client), the status it left and reached, the reason and a new end date. Nothing else
 * of the row is read, so a payment's internals never reach the history.
 */
export function toSubscriptionHistoryEntry(row: SubscriptionHistoryRow): SubscriptionHistoryEntry {
  const fromStatus = statusOf(row.beforeJson);
  const endsAt = isoDateTime.safeParse(textOf(row.afterJson, "endsAt"));
  const isStaff = row.actor?.userType === "staff";
  return {
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    kind: kindOf(row, fromStatus),
    by: row.actorType === "system" ? "system" : isStaff ? "staff" : "client",
    actorName: isStaff ? (row.actor?.name ?? null) : null,
    fromStatus,
    toStatus: statusOf(row.afterJson),
    reason: textOf(row.afterJson, "reason"),
    endsAt: endsAt.success ? endsAt.data : null,
  };
}
