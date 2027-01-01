import type { RsvpWedding } from "@ampm/core";

/* Days and times as the guest pages say them. A day is a calendar day ("2027-02-12"), the same in every time zone. */

/** How a language says a day and a time: `RsvpCopy` is one. */
export interface DayWords {
  readonly locale: string;
  readonly time: (clock: string) => string;
}

const day = (date: string) => new Date(`${date}T00:00:00Z`);

const formatter = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });

/**
 * The wedding's days: "12 to 14 February 2027".
 *
 * @example
 * weddingDays({ dateFrom: "2027-02-12", dateTo: "2027-02-14" }, "en-IN"); // "12 to 14 February 2027"
 */
export const weddingDays = (
  { dateFrom, dateTo }: Pick<RsvpWedding, "dateFrom" | "dateTo">,
  locale: string,
): string =>
  between(dateFrom, dateTo, formatter(locale, { day: "numeric", month: "long", year: "numeric" }));

const SHORT = { day: "numeric", month: "short" } as const;

/** "12 Feb". */
export const shortDate = (date: string, locale: string): string =>
  formatter(locale, SHORT).format(day(date));

/** The nights of a room: "12 to 15 Feb". */
export const shortDates = (dateFrom: string, dateTo: string, locale: string): string =>
  between(dateFrom, dateTo, formatter(locale, SHORT));

function between(dateFrom: string, dateTo: string, days: Intl.DateTimeFormat): string {
  if (dateFrom === dateTo) return days.format(day(dateFrom));
  const isEnglish = days.resolvedOptions().locale.startsWith("en");
  if (isEnglish) return days.formatRange(day(dateFrom), day(dateTo)).replace(/\s*–\s*/u, " to ");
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

/** "4 pm", or "शाम 4 बजे"; null while it is to come. */
export const shortTime = (startTime: string | null, { time }: DayWords): string | null =>
  startTime === null ? null : time(startTime);

/**
 * When a function starts, as short as a column's head: "Fri 12, 4 pm"; the day alone while its time is to come.
 *
 * @example
 * dayAndTime({ date: "2027-02-12", startTime: "16:00" }, copy); // "Fri 12, 4 pm"
 */
export function dayAndTime(
  { date, startTime }: { readonly date: string; readonly startTime: string | null },
  words: DayWords,
): string {
  return [shortDay(date, words.locale), shortTime(startTime, words)]
    .filter((part) => part !== null)
    .join(", ");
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
