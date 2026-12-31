import { formatDay, formatNearDay, type GuestLink, type GuestLinkSide } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { SIDE_WORDS } from "@/features/guests/guests.format";

/* What the team reads about the links guests answer from, and where they are (TW-54, D-364, D-373). */

/**
 * What the page shows: whom to call, the links many share, those of the households, and the messages that need somebody;
 * each with what somebody has to be allowed to read for it.
 */
export const LINKS_VIEWS = [
  { view: "calls", label: "To call", needs: "calls" },
  { view: "shared", label: "Shared links", needs: "links" },
  { view: "homes", label: "Household links", needs: "links" },
  { view: "by-hand", label: "To send by hand", needs: "messages" },
  { view: "failed", label: "Didn’t arrive", needs: "messages" },
] as const;
export type LinksView = (typeof LINKS_VIEWS)[number]["view"];

/**
 * The view an address names; whom to call where it names none that is there.
 *
 * @example
 * linksViewOf("failed"); // "failed"
 */
export const linksViewOf = (value: string | undefined): LinksView =>
  LINKS_VIEWS.find(({ view }) => view === value)?.view ?? "calls";

/** A link that more than one household answers from: one for each side, and one for everybody. */
export interface SharedPlace {
  readonly key: string;
  readonly side: GuestLinkSide | null;
  readonly title: string;
}
export const SHARED_PLACES: readonly SharedPlace[] = [
  { key: "wedding", side: null, title: "Everybody" },
  { key: "bride", side: "bride", title: SIDE_WORDS.bride.long },
  { key: "groom", side: "groom", title: SIDE_WORDS.groom.long },
];

/** Whose link it is: "Kapoor", "Bride’s side", "Everybody". */
export const linkName = ({ household, side }: Pick<GuestLink, "household" | "side">): string =>
  household?.name ?? SHARED_PLACES.find((place) => place.side === side)?.title ?? "Everybody";

/**
 * How often it was opened, in a sentence.
 *
 * @example
 * openedWords({ timesOpened: 3, lastOpenedAt: "2026-12-12T…" }, now); // "Opened 3 times, last on 12 December"
 */
export function openedWords(
  { timesOpened, lastOpenedAt }: Pick<GuestLink, "timesOpened" | "lastOpenedAt">,
  now: Date,
): string {
  if (timesOpened === 0 || lastOpenedAt === null) return "Not opened yet";
  const times = timesOpened === 1 ? "once" : `${timesOpened} times, last`;
  return `Opened ${times} on ${formatNearDay(lastOpenedAt, now)}`;
}

/**
 * Where a link stands, in a word or two. A household that never opened its own waits for somebody; one that many share
 * is no one's to open.
 */
export function linkMark({
  state,
  household,
  timesOpened,
}: Pick<GuestLink, "state" | "household" | "timesOpened">): {
  readonly label: string;
  readonly tone: StatusTone;
} {
  if (state === "stopped") return { label: "Stopped", tone: "neutral" };
  if (state === "expired") return { label: "Ran out", tone: "danger" };
  if (timesOpened > 0) {
    return {
      label: timesOpened === 1 ? "Opened once" : `Opened ${timesOpened} times`,
      tone: "info",
    };
  }
  return household
    ? { label: "Never opened", tone: "danger" }
    : { label: "Not opened yet", tone: "neutral" };
}

/** Until when it works: "14 February", or the day it was over. */
export function untilWords(
  { state, opensUntil, stoppedAt }: Pick<GuestLink, "state" | "opensUntil" | "stoppedAt">,
  now: Date,
): string {
  if (state === "stopped")
    return stoppedAt ? `Stopped ${formatNearDay(stoppedAt, now)}` : "Stopped";
  const day = formatNearDay(opensUntil, now, { day: "written" });
  return state === "open" ? day : `Ran out ${day}`;
}

/** A link's row, read out: "Kapoor. Never opened. Works until 14 February". */
export function linkSpoken(link: GuestLink, now: Date): string {
  const until = untilWords(link, now);
  return [
    linkName(link),
    openedWords(link, now),
    link.state === "open" ? `Works until ${until}` : until,
  ].join(". ");
}

/** The last day it opens, and who chose it. */
export const lastDayWords = ({ lastDay, opensUntil }: Pick<GuestLink, "lastDay" | "opensUntil">) =>
  `${formatDay(opensUntil, { day: "written" })}${lastDay === null ? ", when the wedding is over" : ""}`;

/** `show` opens one of the page's views: `guestLinksHref(id, "failed")`. */
export const guestLinksHref = (projectId: string, show?: LinksView): Href => ({
  pathname: "/guests/links",
  params: { wedding: projectId, ...(show ? { show } : {}) },
});
