import { AppError } from "@ampm/core";

/**
 * What somebody saw of a record when they changed it: its version, or from a phone that had no signal only where it
 * stood (D-413). A phone's change holds while the record still stands there, whatever else about it was changed.
 */
export type Seen<Standing> = { readonly version: number } | { readonly seen: Standing };

/** What a change carries, with what its maker saw in place of the version alone. */
export type AsSeen<Request extends { readonly version: number }, Standing> = Omit<
  Request,
  "version"
> &
  Seen<Standing>;

const CHANGED = "Somebody changed this meanwhile. Look at it again";

/** The 409 of a change made on something that stands otherwise now. What stands is kept. */
export class ChangedMeanwhile extends AppError {
  constructor(
    /** Where the record is, or whose, for whoever reads of the clash. */
    readonly stands: string,
    message = CHANGED,
  ) {
    super("conflict", message);
  }
}

/**
 * Refuses a change of a record that isn't as its maker saw it.
 *
 * @example
 * assertAsSeen(row, { version: 3 }); // or { seen: "pending" }, from a phone
 */
export function assertAsSeen<Status extends string>(
  row: { readonly version: number; readonly status: Status },
  sent: Seen<Status>,
  message = CHANGED,
): void {
  const isAsSeen = "version" in sent ? row.version === sent.version : row.status === sent.seen;
  if (!isAsSeen) throw new ChangedMeanwhile(row.status, message);
}

/** Whether a change comes from a phone's list, where words that go nowhere else must not get lost. */
export const isFromList = <Standing>(sent: Seen<Standing>): sent is { readonly seen: Standing } =>
  "seen" in sent;
