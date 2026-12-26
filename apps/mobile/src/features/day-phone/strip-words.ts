import type { PhoneStanding } from "@ampm/api-client";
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

export interface StripWords {
  readonly title: string;
  readonly icon: IconName;
  /** The way to more of it, on the person's own page; null where there is no more to read. */
  readonly more: string | null;
}

const updates = (count: number, one: string, many: string): string =>
  count === 1 ? `1 update ${one}` : `${count} updates ${many}`;

/**
 * What the strip over every page says of the signal and of what waits for it (AC-33.1, AC-33.6), or null while there is
 * nothing to say.
 *
 * @example
 * stripWords({ isOnline: false, standing, isSlow: false, now })?.title;
 * // "No signal since 14:05. 3 updates saved on this phone."
 */
export function stripWords({ isOnline, standing, isSlow, now }: PhoneNow): StripWords | null {
  const waiting = standing?.waiting.length ?? 0;
  const notTaken = standing?.notTaken.length ?? 0;
  if (!isOnline) {
    const icon = "wifi-off";
    if (standing === null) {
      return { title: "No signal. What’s open stays open.", icon, more: null };
    }
    const kept =
      waiting === 0
        ? "Your weddings still open."
        : `${updates(waiting, "saved on this phone", "saved on this phone")}.`;
    const since = sinceWords(standing.heardAt, now);
    return { title: `No signal since ${since}. ${kept}`, icon, more: waiting > 0 ? "Look" : null };
  }
  if (notTaken > 0) {
    const title = updates(notTaken, "wasn’t taken", "weren’t taken");
    return { title: `${title}.`, icon: "alert-circle", more: "See why" };
  }
  if (!isSlow || waiting === 0) return null;
  const title = `${updates(waiting, "is still being sent", "are still being sent")}.`;
  return { title, icon: "clock", more: "Look" };
}
