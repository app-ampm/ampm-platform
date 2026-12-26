import type { WaitingChanges } from "@ampm/api-client";

import { ownerOf, type DayKnown } from "./day-known";
import type { DayTables } from "./day-vault";

/** Does something with the file, in its turn, while it is known whose it is. */
type Within = <T>(
  work: (tables: DayTables, known: DayKnown) => Promise<T>,
) => Promise<T | undefined>;

export interface OwnListOptions {
  readonly within: Within;
  readonly random: () => string;
  readonly now: () => Date;
  /** Tells the pages that something waits which didn't, or waits no more. */
  readonly tell: () => void;
}

/** What waits to be sent of what its owner did. */
export async function waitingOf({ changes }: DayTables, known: DayKnown): Promise<WaitingChanges> {
  return { ...(await changes.waiting(known.ownerId)), by: ownerOf(known) };
}
