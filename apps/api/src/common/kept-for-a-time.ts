import { addDays, type RetentionKind, type RetentionPolicy } from "@ampm/core";

/*
 * What a module holds for a time and no longer (AC-15.8, AC-27.3, D-395). Each module that keeps such a thing says what is
 * due and takes it off, by a `KeptForATime` of its own; the retention module puts it to a Super Admin, and asks for it to
 * be erased once somebody said yes. Nothing goes by itself (Q8, Q17).
 */

/** How long things are kept, and what day it is in India. */
export interface RetentionClock {
  readonly periods: RetentionPolicy;
  readonly today: string;
}

/** Whose time is up, or soon is: a wedding, or an enquiry. */
export interface DueToGo {
  readonly subjectId: string;
  /** The day by which AMPM said it would be gone; the first of them, where they go on several. */
  readonly goesOn: string;
  readonly count: number;
}

/** Who agreed that it goes, and when. */
export interface Agreed {
  readonly by: string;
  readonly at: Date;
}

export abstract class KeptForATime {
  abstract readonly kind: RetentionKind;

  /** Brings up to date what is stored of when something goes, before anybody is asked. */
  freshen(_clock: RetentionClock): Promise<void> {
    return Promise.resolve();
  }

  /** All that is to be proposed today; of one wedding or enquiry alone when it is named. */
  abstract due(clock: RetentionClock, subjectId?: string): Promise<DueToGo[]>;

  /**
   * Takes off for good what is due of it, and answers how many went. What changed since the yes is looked at again: what
   * is not due any more stays. Asked a second time it finishes what a first one began.
   */
  abstract erase(subjectId: string, clock: RetentionClock, agreed: Agreed): Promise<number>;
}

/**
 * The last day something may have to go on for it to be proposed today. It is proposed some days before, never before the
 * time it is kept began.
 *
 * @example
 * proposedThrough({ periods, today: "2027-03-09" }, 30); // "2027-03-16", with seven days' notice
 */
export const proposedThrough = (
  { periods: { proposeDaysBefore }, today }: RetentionClock,
  keptDays = Infinity,
): string => addDays(today, Math.min(proposeDaysBefore, keptDays));
