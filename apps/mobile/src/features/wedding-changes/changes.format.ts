import {
  capitalised,
  clientAmount,
  countWord,
  formatDayRange,
  formatShortDay,
  listInWords,
  shiftPercent,
  type Money,
  type TaskStatus,
  type WeddingChange,
  type WeddingChangeFacts,
} from "@ampm/core";

import { percentText, priceText, shiftText } from "@/features/wedding-budget/budget.format";

/*
 * What the team reads of a wedding's large changes (TW-32, TW-36, D-327): what changed, from what to what, and
 * who has still to look again. The words of the tasks themselves are the server's. No fetching.
 */

export interface ChangeWords {
  readonly title: string;
  /** How it stood before and how it stands now. */
  readonly detail: string;
}

/** "One change to look at", "Three changes to look at". */
export const changesTitle = (count: number): string =>
  `${capitalised(countWord(count))} ${count === 1 ? "change" : "changes"} to look at`;

type Place = Extract<WeddingChangeFacts, { kind: "main_hotel" }>["before"];

/** From one place to another, either of which may be none. Two sentences: a place is often named with its hotel. */
function placeWords(before: Place, after: Place): string {
  const was = before ? `It was ${before.name}. ` : "";
  return `${was}${after ? `Now it’s ${after.name}.` : "Another is still to be chosen."}`;
}

/** Which way an amount went, and how far: "went up by 12%". */
function wentWords(before: Money, after: Money): string {
  const change = clientAmount(after.minor - before.minor);
  const percent = shiftPercent({ change, base: before });
  const way = change.minor < 0 ? "down" : "up";
  return percent === null ? `went ${way}` : `went ${way} by ${percentText(percent)}`;
}

const amountWords = (before: Money, after: Money): string =>
  `${priceText(before)} before, ${priceText(after)} now`;

/**
 * One large change in words, by its kind.
 *
 * @example
 * changeWords({ kind: "budget_line", line, before, after });
 * // { title: "Flowers went up by 12%", detail: "₹5,00,000 before, ₹5,60,000 now" }
 */
export function changeWords(what: WeddingChangeFacts, now: Date): ChangeWords {
  switch (what.kind) {
    case "wedding_dates": {
      const { before, after } = what;
      return {
        title: "The wedding has new dates",
        detail: `${formatDayRange(before.dateFrom, before.dateTo)} before, ${formatDayRange(after.dateFrom, after.dateTo)} now`,
      };
    }
    case "main_hotel":
      return { title: "The main hotel changed", detail: placeWords(what.before, what.after) };
    case "function_date":
      return {
        title: `${what.function.name} has a new day`,
        detail: `${formatShortDay(what.before, now)} before, ${formatShortDay(what.after, now)} now`,
      };
    case "function_venue":
      return {
        title: `${what.function.name} has a new place`,
        detail: placeWords(what.before, what.after),
      };
    case "budget_line":
      return {
        title: `${what.line.title} ${wentWords(what.before, what.after)}`,
        detail: amountWords(what.before, what.after),
      };
    case "budget_total":
      return {
        title: `The whole budget ${wentWords(what.before, what.after)}`,
        detail: amountWords(what.before, what.after),
      };
    case "client_request":
      return {
        title: `We said yes to “${what.request.title}”`,
        detail: `${shiftText(what.amount)} on ${what.line.title}`,
      };
  }
}

/** "By Ishaan Verma, 9 Nov". */
export const madeWords = (
  { changedBy, changedAt }: Pick<WeddingChange, "changedBy" | "changedAt">,
  now: Date,
): string => `By ${changedBy.name}, ${formatShortDay(changedAt, now)}`;

const isDone = (status: TaskStatus): boolean => status === "completed" || status === "cancelled";

type Looks = Pick<WeddingChange, "asked" | "waiting" | "reviews">;

/** The reader's own look, while they have still to do it. */
export const yourLook = ({ reviews }: Pick<WeddingChange, "reviews">) =>
  reviews.find(({ isYours, status }) => isYours && !isDone(status));

/**
 * Who has still to look, by name where the reader may open every one of their tasks.
 *
 * @example
 * looksWords(change); // "Still to look: you and Amar Singh"
 */
export function looksWords({ asked, waiting, reviews }: Looks): string {
  const names = reviews
    .filter(({ status }) => !isDone(status))
    .map(({ person, isYours }) => (isYours ? "you" : person.name));
  if (names.length > 0 && names.length === waiting) return `Still to look: ${listInWords(names)}`;
  const have = waiting === 1 ? "has" : "have";
  return `${capitalised(countWord(waiting))} of ${countWord(asked)} ${asked === 1 ? "person" : "people"} ${have} still to look`;
}
