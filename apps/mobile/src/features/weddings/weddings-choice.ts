import type { WeddingsQuery } from "@ampm/api-client";
import { capitalised, type WeddingProjectCounts } from "@ampm/core";

import { weddingsQuery, weddingsViewOption, type WeddingsView } from "./weddings-views";

/* Which weddings the page of the team's new look shows (D-361): how near they are, and who runs them. */

export type WeddingsShow = Exclude<WeddingsView, "mine">;

/** Anyone's weddings, and the reader's own; any other `runBy` is a colleague's id. */
export const ANYONE = "anyone";
export const ME = "me";

export interface WeddingsChoice {
  readonly show: WeddingsShow;
  readonly runBy: string;
}

export const EVERY_WEDDING: WeddingsChoice = { show: "comingUp", runBy: ANYONE };

export const SHOW_OPTIONS: readonly { readonly value: WeddingsShow; readonly label: string }[] = (
  ["comingUp", "closing", "finished"] as const
).map((value) => ({ value, label: weddingsViewOption(value).label }));

/** What the server is asked for. */
export function choiceQuery(
  { show, runBy }: WeddingsChoice,
  { search, userId }: { readonly search: string; readonly userId: string | undefined },
): WeddingsQuery {
  const lead = runBy === ME ? userId : runBy;
  const byWhom = runBy === ANYONE || !lead ? {} : { leadUserId: lead };
  return { ...weddingsQuery(show, { search, userId }), ...byWhom };
}

const WORDS: Readonly<Record<WeddingsShow, string>> = {
  comingUp: "coming up",
  closing: "closing",
  finished: "finished",
};

/**
 * What the page says under its title: how many there are, while nothing else narrows them, and their order.
 *
 * @example
 * listLine(counts, EVERY_WEDDING, true); // "18 coming up, the soonest first"
 */
export function listLine(
  counts: WeddingProjectCounts | undefined,
  { show }: WeddingsChoice,
  isWhole: boolean,
): string {
  const order = show === "finished" ? "the latest first" : "the soonest first";
  const count = counts?.[show] ?? 0;
  if (count === 0 || !isWhole) return capitalised(order);
  return `${count} ${WORDS[show]}, ${order}`;
}
