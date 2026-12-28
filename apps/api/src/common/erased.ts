import { addDays, BACKUP_KEPT_DAYS, indiaDay } from "@ampm/core";

/** What the history says of something erased. */
export interface Erased {
  readonly erased: true;
  /** The last day a backup of AMPM's may still hold it. */
  readonly inBackupsUntil: string;
}

/**
 * That something was erased at a time, and until which day AMPM's backups may still hold it.
 *
 * @example
 * erased(new Date("2026-12-28T06:00:00Z")); // { erased: true, inBackupsUntil: "2027-01-18" }
 */
export const erased = (at: Date): Erased => ({
  erased: true,
  inBackupsUntil: addDays(indiaDay(at), BACKUP_KEPT_DAYS),
});
