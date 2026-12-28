import type { UpdatesBoard } from "@ampm/core";

import type { AttentionItem, Found } from "./attention-item";
import { keyItems, phoneItems } from "./attention-outside";
import { serverItems } from "./attention-server";
import { reportNow, type Known } from "./knowledge";
import { whenIn } from "./updates.words";

/*
 * What needs the Super Admin, the most urgent first (D-440): each line says what is the matter, what that means and where
 * it is settled. No fetching.
 */

function helper({ isHelperHere, helperSeenAt }: UpdatesBoard, now: Date): Found {
  if (isHelperHere) return null;
  const about = { key: "helper", icon: "wifi-off", to: "connections" } as const;
  if (!helperSeenAt) {
    return {
      ...about,
      title: "The server isn’t set up for this page yet",
      detail:
        "One command on the server turns it on. It is in the notes for the production server, under “Updates from the Developer page”.",
    };
  }
  return {
    ...about,
    title: "The server has stopped listening",
    detail: `It was last heard of ${whenIn(helperSeenAt, now)}. How things are now isn’t known, and nothing can be put live from here until it is back.`,
  };
}

/**
 * Everything the Super Admin should know of, the most urgent first. Whether the rest is in order is `isAllKnown`'s to say.
 *
 *   attentionItems(known, new Date()).filter(({ isPassing }) => !isPassing).length; // 3 to do
 */
export function attentionItems(known: Known, now: Date): readonly AttentionItem[] {
  const { board, phones, keys } = known;
  const report = reportNow(board);
  return [
    helper(board, now),
    ...serverItems(report, board, now),
    ...phoneItems(phones, report),
    ...keyItems(keys),
  ].filter((item) => item !== null);
}
