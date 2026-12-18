const IST = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * A time as AMPM's emails state it: the date and time in India, with the zone named so a reader
 * elsewhere can tell. Built from the parts, so it reads the same whatever the runtime's ICU joins them
 * with.
 *
 * @example
 * istDateTime(new Date("2026-12-24T10:00:00Z")); // "24 December 2026, 15:30 IST"
 */
export function istDateTime(at: Date): string {
  const parts = IST.formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("day")} ${part("month")} ${part("year")}, ${part("hour")}:${part("minute")} IST`;
}
