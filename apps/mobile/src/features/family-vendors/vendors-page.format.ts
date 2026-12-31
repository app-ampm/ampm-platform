import { capitalised, countWord, formatNearDay } from "@ampm/core";

import { chooseBy, workName } from "./family-vendors.format";
import type { FamilyWork } from "./family-works";

/* What stands over and under the vendors to choose from (AVendors2). No fetching. */

/** Where one kind of work stands, on its chip: "Photography, 3 to choose from", "Décor, booked". */
export function workChip(work: FamilyWork, works: readonly FamilyWork[]): string {
  const { standing, open, chosen } = work;
  const stands = {
    choose: `${open.length} to ${open.length === 1 ? "look at" : "choose from"}`,
    price: "price to agree",
    settled: chosen?.option.standing === "booked" ? "booked" : "chosen",
    looking: "we’re looking again",
  }[standing];
  return `${workName(work, works)}, ${stands}`;
}

/** What it is for, inside a sentence: "the whole wedding", "Sangeet, 13 February". */
const forWhat = ({ function: at }: Pick<FamilyWork, "function">, now: Date): string =>
  at ? `${at.name}, ${formatNearDay(at.functionDate, now)}` : "the whole wedding";

/**
 * Under the question: how many there are and for what, and by when to choose.
 *
 * @example
 * chooseLine(work, now);
 * // "Three for the whole wedding. See their work, then choose one by 29 December. Everything goes through us."
 */
export function chooseLine(work: FamilyWork, now: Date): string {
  const { open } = work;
  const many = `${capitalised(countWord(open.length))} for ${forWhat(work, now)}.`;
  const us = "Everything goes through us.";
  if (!open.some(({ option }) => option.canDecide)) return `${many} ${us}`;
  const due = chooseBy(work, now);
  const by = due?.startsWith("By ") ? ` by ${due.slice(3)}` : "";
  // Nothing closes on the day, so one that is behind them is only said.
  const late =
    due && by === "" ? ` Your answer ${due.toLowerCase().charAt(0)}${due.slice(1)}.` : "";
  const choose = open.length === 1 ? "choose" : "choose one";
  return `${many} See their work, then ${choose}${by}.${late} ${us}`;
}

/** What a no to everybody still open does, and what comes after it. */
export function noneWords({ open }: Pick<FamilyWork, "open">): {
  readonly title: string;
  readonly text: string;
} {
  const next = "Tell us what’s missing, and we’ll look again.";
  if (open.length === 1)
    return { title: "This one doesn’t feel right?", text: `That says no to them. ${next}` };
  const all = open.length === 2 ? "both" : `all ${countWord(open.length)}`;
  return { title: "None of these feels right?", text: `That says no to ${all}. ${next}` };
}
