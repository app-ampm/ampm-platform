import type {
  DepartureOutcome,
  DepartureStanding,
  LeavingHome,
  LeavingPerson,
} from "./schemas/departures";

/** What AMPM knows of how one guest leaves. */
export interface Leaving {
  /** What somebody of the team said; null while nobody did. */
  readonly said: {
    readonly outcome: DepartureOutcome;
    readonly at: string;
    readonly by: string | null;
  } | null;
  /** When the key of each of their rooms was given back; null for one they still have. */
  readonly keysBackAt: readonly (string | null)[];
  /** The day a flight, a train or a drive takes them home; null while nobody has said it. */
  readonly homewardOn: string | null;
}

const HERE = { standing: "here", at: null, by: null } as const;

/** When the last of their keys was given back; null while they have one, or never had any. */
function lastKeyBack(keys: readonly (string | null)[]): string | null {
  const back = keys.filter((at) => at !== null);
  return back.length < keys.length ? null : (back.sort().at(-1) ?? null);
}

/**
 * Whether a guest is still here (D-424). Whoever gave their key back has left too, unless AMPM knows what takes them home
 * and that day is not over: a family that checks out at eleven and flies at eight is at lunch, and its car still waits.
 *
 * @example
 * departureOf({ said: null, keysBackAt: [elevenOClock], homewardOn: "2027-02-14" }, "2027-02-14").standing; // "here"
 */
export function departureOf(
  { said, keysBackAt, homewardOn }: Leaving,
  today: string,
): Pick<LeavingPerson, "standing" | "at" | "by"> {
  if (said) {
    const { outcome, at, by } = said;
    return { standing: outcome, at: outcome === "left" ? at : null, by };
  }
  const at = lastKeyBack(keysBackAt);
  const isWaiting = homewardOn !== null && homewardOn >= today;
  return at === null || isWaiting ? HERE : { standing: "left", at, by: null };
}

/**
 * How many of these people have left, are still here, and never came.
 *
 * @example
 * departureCounts(departures.homes); // { here: 40, left: 142, never_came: 2 }
 */
export function departureCounts(
  homes: readonly Pick<LeavingHome, "people">[],
): Readonly<Record<DepartureStanding, number>> {
  const counts = { here: 0, left: 0, never_came: 0 };
  for (const { standing } of homes.flatMap(({ people }) => people)) counts[standing] += 1;
  return counts;
}
