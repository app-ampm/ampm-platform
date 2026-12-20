import { errors } from "@ampm/core";
import { decide, decideReach } from "@ampm/policy";

import { type Principal, toPolicyPrincipal } from "../../../policy/principal.types.js";

/** The staff key that reads one's own notices (permission-matrix §5.1 "Notifications log", own). */
const STAFF_READ = "admin.notifications.read";
/** The §6 row of a client's or the demo's own inbox. */
const CLIENT_ROW = "notifications";

/**
 * The caller's user id when they may read their own notices, in the inbox or pushed to their phone;
 * otherwise the 404 of no inbox (security.md). Staff read theirs through the Notifications log row at
 * own scope, a client or demo prospect through §6 "Notifications (own inbox)".
 *
 * @example
 * const userId = ownInboxReader(principal);
 */
export function ownInboxReader(principal: Principal): string {
  if (principal.type === "system") throw errors.notFound("No such notification");
  const allowed =
    principal.type === "staff"
      ? decide(toPolicyPrincipal(principal), STAFF_READ, { ownerId: principal.userId }).allowed
      : decideReach(principal.type, CLIENT_ROW, "read").allowed;
  if (!allowed) throw errors.notFound("No such notification");
  return principal.userId;
}
