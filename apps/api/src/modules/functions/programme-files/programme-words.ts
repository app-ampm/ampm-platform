import { dayInFull, spokenSpan, type ClientFunctionDetail } from "@ampm/core";

type Line = ClientFunctionDetail["programme"][number];

/** "Saturday 13 February 2027, 7:30 pm to 1 am". */
export function whenOf(fn: ClientFunctionDetail): string {
  const span = spokenSpan(fn);
  return `${dayInFull(fn.functionDate)}, ${span.charAt(0).toLowerCase()}${span.slice(1)}`;
}

/** Where it is, as somebody going there needs it; null while it has no place. */
export function whereOf({ venue }: ClientFunctionDetail): string | null {
  if (venue === null) return null;
  return [venue.name, venue.hotelName, venue.address].filter(Boolean).join(", ");
}

/** What a guest would want to know beside when and where. */
export const aboutOf = ({ theme, dressCode }: ClientFunctionDetail): string[] => [
  ...(theme === null ? [] : [`Theme: ${theme}`]),
  ...(dressCode === null ? [] : [`What to wear: ${dressCode}`]),
];

/** "7:30 pm", or "7:30 pm to 8 pm". */
export const lineTime = (line: Line): string =>
  line.endTime === null ? spokenSpan(line).replace(/^From /, "") : spokenSpan(line);
