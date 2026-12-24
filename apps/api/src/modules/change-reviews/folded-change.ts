import { weddingChangeFacts, type WeddingChangeFacts } from "@ampm/core";

/** What says that something stands where it stood: a place by which it is, whatever it is called now. */
const standing = (value: unknown): string =>
  JSON.stringify(typeof value === "object" && value !== null && "id" in value ? value.id : value);

/**
 * A change with an earlier one of the same thing taken in, that nobody had begun to look at: from how it stood
 * before the first to how it stands now. Null when that is no change at all, so there is nothing to look at.
 *
 * @example
 * // Sangeet went from the 14th to the 15th, and then to the 16th.
 * withEarlier(toThe16th, toThe15th); // from the 14th to the 16th
 */
export function withEarlier(
  now: WeddingChangeFacts,
  earlier: WeddingChangeFacts,
): WeddingChangeFacts | null {
  if (now.kind === "client_request" || earlier.kind !== now.kind) return now;
  if (standing(now.after) === standing(earlier.before)) return null;
  return weddingChangeFacts.parse({ ...now, before: earlier.before });
}
