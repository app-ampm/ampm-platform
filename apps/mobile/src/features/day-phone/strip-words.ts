import type { PhoneStanding } from "@ampm/api-client";
import { clockTime } from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { sinceWords } from "./change-words";

/** How the phone stands: whether AMPM can be reached, and its own list where it keeps one. */
export interface PhoneNow {
  readonly isOnline: boolean;
  readonly standing: PhoneStanding | null;
  /** Something has waited for longer than a send takes, with a signal. */
  readonly isSlow: boolean;
  readonly now: Date;
}

/** So long before a sign-in ends the strip begins to say so: time enough to find a quiet moment. */
const SAID_BEFORE_MS = 3 * 60 * 60_000;

/** When the sign-in ends, once that is close; null before, and where it is over already. */
function endsSoon({ standing, now }: PhoneNow): string | null {
  const endsAt = standing?.signInEndsAt ?? null;
  const left = endsAt === null ? 0 : Date.parse(endsAt) - now.getTime();
  return left > 0 && left <= SAID_BEFORE_MS ? endsAt : null;
}

export interface StripWords {
  readonly title: string;
  readonly icon: IconName;
  /** The way to more of it, on the person's own page; null where there is no more to read. */
  readonly more: string | null;
}

const updates = (count: number, one: string, many: string): string =>
  count === 1 ? `1 update ${one}` : `${count} updates ${many}`;

/** What is safe on a phone that waits for nothing, by how many weddings really open on it. */
function openWords(opens: number): string {
  if (opens === 0) return "What’s open stays open.";
  return opens === 1 ? "Your wedding still opens." : "Your weddings still open.";
}

/**
 * What the strip over every page says of the signal, of what waits for it (AC-33.1, AC-33.6) and of a sign-in that is
 * about to end (D-415), or null while there is nothing to say.
 *
 * @example
 * stripWords({ isOnline: false, standing, isSlow: false, now })?.title;
 * // "No signal since 14:05. 3 updates saved on this phone."
 */
export function stripWords(phone: PhoneNow): StripWords | null {
  const { isOnline, standing, isSlow, now } = phone;
  const waiting = standing?.waiting.length ?? 0;
  const notTaken = standing?.notTaken.length ?? 0;
  if (!isOnline) {
    const icon = "wifi-off";
    if (standing === null) {
      return { title: "No signal. What’s open stays open.", icon, more: null };
    }
    const kept =
      waiting === 0
        ? openWords(standing.opens)
        : `${updates(waiting, "saved on this phone", "saved on this phone")}.`;
    const since = sinceWords(standing.heardAt, now);
    return { title: `No signal since ${since}. ${kept}`, icon, more: waiting > 0 ? "Look" : null };
  }
  if (notTaken > 0) {
    const title = updates(notTaken, "wasn’t taken", "weren’t taken");
    return { title: `${title}.`, icon: "alert-circle", more: "See why" };
  }
  if (isSlow && waiting > 0) {
    const title = `${updates(waiting, "is still being sent", "are still being sent")}.`;
    return { title, icon: "refresh", more: "Look" };
  }
  const endsAt = endsSoon(phone);
  if (endsAt === null) return null;
  const title = `Your sign-in ends at ${clockTime(endsAt)}. Sign in again before then.`;
  return { title, icon: "alert-circle", more: "Look" };
}
