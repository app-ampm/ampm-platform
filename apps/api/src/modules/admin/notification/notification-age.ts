import { CODE_TEMPLATE } from "@ampm/core";

import { ONE_TIME_CODE_TTL_MS } from "../../../identity/one-time-code.js";
import type { NotificationRow } from "./notification.repository.js";

const HOUR_MS = 60 * 60 * 1000;

/** What a message carries that runs out: a one-time code, and the link for a new password. */
const HOLDS_FOR_MS: ReadonlyMap<string, number> = new Map([
  [CODE_TEMPLATE, ONE_TIME_CODE_TTL_MS],
  ["hotel_form.code", ONE_TIME_CODE_TTL_MS],
  ["auth.password_reset", HOUR_MS],
]);

/** Anything else is news for a day. */
const WORTH_SENDING_MS = 24 * HOUR_MS;

/**
 * Whether a message has waited too long to be sent (D-452): what it carries no longer works, or it would tell somebody
 * today what was so yesterday. A notice in the app has no such end: its row is the notice, and says when it was written.
 */
export function isPastUse(
  {
    templateKey,
    channel,
    createdAt,
  }: Pick<NotificationRow, "templateKey" | "channel" | "createdAt">,
  now: Date,
): boolean {
  if (channel === "in_app") return false;
  const worthMs = HOLDS_FOR_MS.get(templateKey) ?? WORTH_SENDING_MS;
  return now.getTime() - createdAt.getTime() >= worthMs;
}
