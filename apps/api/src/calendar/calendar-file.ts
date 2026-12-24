/*
 * A calendar file (iCalendar, RFC 5545): the days of something, for the calendar of whoever opens it (CP-38, D-339).
 * It holds what is put in it and asks nothing: no alarm, no guest list and no address to write back to.
 */

/** When an event is: from a moment until another, or the whole of a day while nobody has said the time. */
export type CalendarWhen =
  { readonly day: string } | { readonly from: Date; readonly until: Date | null };

export interface CalendarEvent {
  /** Always the same for the same thing, so that a newer file moves the event and never adds a second one. */
  readonly id: string;
  readonly title: string;
  readonly when: CalendarWhen;
  readonly place: string | null;
  /** Lines of plain text, joined as they are. */
  readonly notes: readonly string[];
  readonly isCertain: boolean;
  /** Marks a day without taking it up: something due by it, where a person is as free as before. */
  readonly takesNoTime?: boolean;
}

export interface CalendarFile {
  readonly name: string;
  /** The day it speaks of: the same events on the same day are the same file. */
  readonly madeOn: Date;
  readonly events: readonly CalendarEvent[];
  /** For a file a calendar fetches again by itself: how many hours it may wait. */
  readonly refreshHours?: number;
}

/** The most bytes a line of the file may have before it goes on to the next one. */
const LINE_BYTES = 75;

const utc = (moment: Date): string => moment.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** Text with the characters the format gives a meaning to written out, and no other control character. */
const escaped = (text: string): string =>
  text
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex -- the ones that would end a line of the file, or break a reader
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    .replace(/[\\;,]/g, (character) => `\\${character}`)
    .replace(/\n/g, "\\n");

/** A line cut where it is too long, never inside a character; what follows a cut starts with a space. */
function folded(line: string): string {
  const parts: string[] = [];
  let part = "";
  for (const character of line) {
    if (Buffer.byteLength(part + character) > LINE_BYTES) {
      parts.push(part);
      part = " ";
    }
    part += character;
  }
  return [...parts, part].join("\r\n");
}

function whenLines(when: CalendarWhen): string[] {
  if ("day" in when) return [`DTSTART;VALUE=DATE:${when.day.replaceAll("-", "")}`];
  const until = when.until === null ? [] : [`DTEND:${utc(when.until)}`];
  return [`DTSTART:${utc(when.from)}`, ...until];
}

const eventLines = (event: CalendarEvent, madeOn: Date): string[] => [
  "BEGIN:VEVENT",
  `UID:${event.id}`,
  `DTSTAMP:${utc(madeOn)}`,
  ...whenLines(event.when),
  `SUMMARY:${escaped(event.title)}`,
  ...(event.place === null ? [] : [`LOCATION:${escaped(event.place)}`]),
  ...(event.notes.length === 0 ? [] : [`DESCRIPTION:${escaped(event.notes.join("\n"))}`]),
  `STATUS:${event.isCertain ? "CONFIRMED" : "TENTATIVE"}`,
  ...(event.takesNoTime ? ["TRANSP:TRANSPARENT"] : []),
  "END:VEVENT",
];

/** How often to fetch it again, in the format's own word and in the older one Outlook reads. */
const refreshLines = (hours: number): string[] => [
  `REFRESH-INTERVAL;VALUE=DURATION:PT${hours}H`,
  `X-PUBLISHED-TTL:PT${hours}H`,
];

/**
 * The file, as bytes to keep or to send.
 *
 * @example
 * writeCalendar({ name: "Rhea & Aarav", madeOn, events: [{ id, title: "Sangeet", when: { from, until }, … }] });
 */
export function writeCalendar({ name, madeOn, events, refreshHours }: CalendarFile): Buffer {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AMPM//Wedding programme//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escaped(name)}`,
    ...(refreshHours === undefined ? [] : refreshLines(refreshHours)),
    ...events.flatMap((event) => eventLines(event, madeOn)),
    "END:VCALENDAR",
  ];
  return Buffer.from(`${lines.map(folded).join("\r\n")}\r\n`, "utf8");
}
