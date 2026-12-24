/*
 * Days and times of day between the wire and their columns. A `@db.Date` column is read as midnight UTC of
 * its day, and a `@db.Time` one as that time on 1 January 1970 in UTC, so neither ever passes through this
 * machine's own zone.
 */

/** A stored day as the wire carries it: "2027-11-20". */
export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** A day off the wire as it is stored. */
export const storedDay = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** A stored time of day as the wire carries it: "19:30". */
export const clockTime = (time: Date): string => time.toISOString().slice(11, 16);

/** A time of day off the wire as it is stored. */
export const storedTime = (time: string): Date => new Date(`1970-01-01T${time}:00.000Z`);
