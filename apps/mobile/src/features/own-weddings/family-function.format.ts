import { dayOfWeek, shortDayOfWeek, spokenTime, type ClientFunction } from "@ampm/core";
import type { Href } from "expo-router";

import { cancelledWords, functionStatus } from "@/features/wedding-functions/functions.format";

/*
 * The words of a function as the wedding's own family reads it (CP-22, CP-23, D-316): when it is, where, and
 * how it goes. Times are as a family says them ("7:30 pm"); the team's pages keep the 24-hour clock.
 */

type Times = Pick<ClientFunction, "startTime" | "endTime">;

const NOON = "12:00";
const EVENING = "17:00";

/** The family's page of one function (CP-23). */
export const familyFunctionHref = (projectId: string, functionId: string): Href => ({
  pathname: "/portal/wedding/functions/[functionId]",
  params: { functionId, wedding: projectId },
});

/** "Fri 12 Feb, 4 pm": when a function is, on its card. */
export function functionWhen({
  functionDate,
  startTime,
}: Pick<ClientFunction, "functionDate" | "startTime">): string {
  const day = shortDayOfWeek(functionDate);
  return startTime === null ? `${day}, time to come` : `${day}, ${spokenTime(startTime)}`;
}

/** "4 pm to 8 pm"; "From 4 pm" while nobody has said when it ends. */
export function spokenSpan({ startTime, endTime }: Times): string {
  if (startTime === null) return "Time to come";
  const from = spokenTime(startTime);
  return endTime === null ? `From ${from}` : `${from} to ${spokenTime(endTime)}`;
}

/** Whether it is going ahead: "Planned", "Confirmed", "Cancelled on 3 Nov 2026". */
export function standingWords({ status, cancelledAt }: ClientFunction): string {
  return cancelledAt ? cancelledWords(cancelledAt) : functionStatus(status).label;
}

/** What something designed for it says on its card while it waits for the family: "The sangeet stage, to decide". */
export const decideWords = (title: string): string => `${title}, to decide`;

/** What a screen reader hears for one: "Sangeet, Saturday 13 February, 7:30 pm, Lakeside Lawn, Planned". */
export function functionSpoken(fn: ClientFunction): string {
  const { name, functionDate, startTime, venue } = fn;
  const time = startTime === null ? "time to come" : spokenTime(startTime);
  return [name, dayOfWeek(functionDate), time, venue?.name, standingWords(fn)]
    .filter(Boolean)
    .join(", ");
}

/** Under a function's name: "Saturday 13 February, 7:30 pm to 1 am. Lakeside Lawn." */
export function familySentence(fn: ClientFunction): string {
  const span = spokenSpan(fn);
  const when = `${dayOfWeek(fn.functionDate)}, ${span.charAt(0).toLowerCase()}${span.slice(1)}.`;
  if (fn.venue) return `${when} ${fn.venue.name}.`;
  return fn.status === "cancelled" ? when : `${when} The venue is still to come.`;
}

/** Over the programme: "How the evening goes", by when the function starts. */
export function programmeTitle({ startTime }: Pick<ClientFunction, "startTime">): string {
  if (startTime === null) return "How it goes";
  const part = startTime < NOON ? "morning" : startTime < EVENING ? "afternoon" : "evening";
  return `How the ${part} goes`;
}

/** The functions still to happen: a cancelled one has no place among them. */
export const standingFunctions = (
  functions: readonly ClientFunction[],
): readonly ClientFunction[] => functions.filter(({ status }) => status !== "cancelled");
