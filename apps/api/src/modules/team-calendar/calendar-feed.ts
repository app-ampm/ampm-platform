import type { CalendarEntry } from "@ampm/core";

import { writeCalendar, type CalendarEvent } from "../../calendar/calendar-file.js";
import { calendarWhen } from "../../calendar/calendar-when.js";

/** How soon a phone is asked to look again. Its own settings have the last word. */
const REFRESH_HOURS = 1;

const ofWedding = (what: string, wedding: { readonly name: string } | null): string =>
  wedding ? `${what}, ${wedding.name}` : what;

/** What a person reads on their phone: what it is, and which wedding it belongs to. */
function titleOf(entry: CalendarEntry): string {
  const { kind, title, wedding } = entry;
  if (kind === "function") return ofWedding(title, wedding);
  if (kind === "wedding") return `Wedding day, ${title}`;
  if (kind === "shift") return ofWedding(`Your shift: ${title}`, wedding);
  if (kind === "visit") return `Visit, ${title}`;
  if (kind === "payment") return ofWedding(`Payment due: ${title}`, wedding);
  if (kind === "answer") return ofWedding(`Answer due: ${title}`, wedding);
  return ofWedding(`Due: ${title}`, wedding);
}

/** What happens takes a person's time; what is due by then does not. */
const HAPPENS: ReadonlySet<CalendarEntry["kind"]> = new Set([
  "function",
  "shift",
  "wedding",
  "visit",
]);

function toEvent(entry: CalendarEntry): CalendarEvent {
  const { kind, id, day, time } = entry;
  const isEvent = kind === "function" || kind === "visit";
  return {
    // Steady, so that a day that moves moves on the phone too. A wedding has one for each of its days.
    id: `${kind === "wedding" ? `${kind}-${id}-${day}` : `${kind}-${id}`}@ampm`,
    title: titleOf(entry),
    when: calendarWhen({
      day,
      time,
      until: kind === "function" || kind === "shift" ? entry.until : null,
    }),
    place: null,
    notes: [],
    isCertain: isEvent ? entry.isConfirmed : true,
    takesNoTime: !HAPPENS.has(kind),
  };
}

/**
 * A person's calendar as their phone fetches it (architecture §10, D-341): titles and times only. Whoever has the
 * link reads it, so it has no place, note, client or amount, and leaves out the tasks other people do.
 *
 * @example
 * calendarFeed(await this.calendar.between(reader, span), new Date());
 */
export const calendarFeed = (entries: readonly CalendarEntry[], madeOn: Date): Buffer =>
  writeCalendar({
    name: "AMPM",
    madeOn,
    events: entries.filter(({ kind, isMine }) => kind !== "task" || isMine).map(toEvent),
    refreshHours: REFRESH_HOURS,
  });
