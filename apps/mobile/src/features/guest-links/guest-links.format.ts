import { formatDay, formatShortDay, type GuestLink, type GuestLinkSide } from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";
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
 * How often it was opened.
 *
 * @example
 * openedWords({ timesOpened: 3, lastOpenedAt: "2026-12-12T…" }, now); // "Opened 3 times, last on 12 Dec"
 */
export function openedWords(
  { timesOpened, lastOpenedAt }: Pick<GuestLink, "timesOpened" | "lastOpenedAt">,
  now: Date,
): string {
  if (timesOpened === 0 || lastOpenedAt === null) return "Not opened yet";
  const times = timesOpened === 1 ? "once" : `${timesOpened} times, last`;
  return `Opened ${times} on ${formatShortDay(lastOpenedAt, now)}`;
}

/** Whether it opens, and until when. */
export function linkChip(
  { state, opensUntil }: Pick<GuestLink, "state" | "opensUntil">,
  now: Date,
): Pick<StatusChipProps, "label" | "tone"> {
  if (state === "stopped") return { label: "Stopped", tone: "neutral" };
  const day = formatShortDay(opensUntil, now, { day: "written" });
  return state === "open"
    ? { label: `Opens until ${day}`, tone: "success" }
    : { label: `Ran out on ${day}`, tone: "danger" };
}

/** The last day it opens, and who chose it. */
export const lastDayWords = ({ lastDay, opensUntil }: Pick<GuestLink, "lastDay" | "opensUntil">) =>
  `${formatDay(opensUntil, { day: "written" })}${lastDay === null ? ", when the wedding is over" : ""}`;

/** `show` opens one of the page's views: `guestLinksHref(id, "failed")`. */
export const guestLinksHref = (projectId: string, show?: LinksView): Href => ({
  pathname: "/guests/links",
  params: { wedding: projectId, ...(show ? { show } : {}) },
});
