import { clockTime, formatDay, formatShortDay, relativeDay } from "@ampm/core";

/**
 * When something happened, as a team table writes it: "Today, 10:14", "Yesterday, 18:20", "2 Nov, 16:32",
 * and with the year once it is another one. A file's date, and a sheet's, is the full `formatMoment`.
 *
 *   whenLabel(event.occurredAt, new Date()) // "Today, 10:14"
 */
export function whenLabel(iso: string, now: Date): string {
  const relative = relativeDay(iso, now);
  const day = relative === formatDay(iso) ? formatShortDay(iso, now) : relative;
  return `${day}, ${clockTime(iso)}`;
}
