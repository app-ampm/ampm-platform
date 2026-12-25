import { spokenTime, type RsvpWedding } from "@ampm/core";

/* Days and times as the guest pages say them. A day is a calendar day ("2027-02-12"), the same in every time zone. */

const day = (date: string) => new Date(`${date}T00:00:00Z`);

const formatter = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });

/**
 * The wedding's days: "12–14 February 2027".
 *
 * @example
 * weddingDays({ dateFrom: "2027-02-12", dateTo: "2027-02-14" }, "en-IN"); // "12–14 February 2027"
 */
export function weddingDays(
  { dateFrom, dateTo }: Pick<RsvpWedding, "dateFrom" | "dateTo">,
  locale: string,
): string {
  const days = formatter(locale, { day: "numeric", month: "long", year: "numeric" });
  if (dateFrom === dateTo) return days.format(day(dateFrom));
  // Node and the browsers space the dash differently, by version: close between two days, open between two months.
  const dash = dateFrom.slice(0, 7) === dateTo.slice(0, 7) ? "–" : " – ";
  return days.formatRange(day(dateFrom), day(dateTo)).replace(/\s*–\s*/u, dash);
}

/** One day in full: "Sunday 24 January". */
export const longDay = (date: string, locale: string): string =>
  formatter(locale, { weekday: "long", day: "numeric", month: "long" })
    .format(day(date))
    .replaceAll(",", "");

/** "Fri 12". */
export const shortDay = (date: string, locale: string): string =>
  `${formatter(locale, { weekday: "short" }).format(day(date))} ${day(date).getUTCDate()}`;

/** "4 pm"; null while it is to come. */
export const shortTime = (startTime: string | null): string | null =>
  startTime === null ? null : spokenTime(startTime);

/**
 * When a function starts, as short as a column's head: "Fri 12, 4 pm"; the day alone while its time is to come.
 *
 * @example
 * dayAndTime({ date: "2027-02-12", startTime: "16:00" }, "en-IN"); // "Fri 12, 4 pm"
 */
export function dayAndTime(
  { date, startTime }: { readonly date: string; readonly startTime: string | null },
  locale: string,
): string {
  return [shortDay(date, locale), shortTime(startTime)].filter((part) => part !== null).join(", ");
}

/** "Raj Niwas Palace, Udaipur", or as much of it as is known. */
export const placeOf = ({ hotel, city }: Pick<RsvpWedding, "hotel" | "city">): string =>
  [hotel, city].filter((part) => part !== null).join(", ");

/**
 * Names in a sentence: "Mehendi, Haldi and Sangeet".
 *
 * @example
 * listed(["Mehendi", "Haldi"], "en-IN"); // "Mehendi and Haldi"
 */
export const listed = (names: readonly string[], locale: string): string =>
  new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
