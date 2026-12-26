/** Asked before a sign-out that would take updates with it which only this phone has (D-415). */
export interface UpdatesQuestion {
  /** How many of them wait; null when the phone can't say. */
  readonly count: number | null;
  /** Whether the page in front has something on it that isn't saved, which goes as well. */
  readonly hasPage: boolean;
  readonly leave: () => void;
}

let question: UpdatesQuestion | null = null;
const listeners = new Set<() => void>();

const say = (next: UpdatesQuestion | null): void => {
  question = next;
  for (const listener of listeners) listener();
};

/** The question that stands, for the sheet that asks it (`UpdatesQuestionHost`). */
export const updatesQuestion = {
  getState: (): UpdatesQuestion | null => question,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  close: (): void => say(null),
};

/**
 * Asks whether to sign out all the same. `false` where nothing is there to ask with, and nobody was asked.
 *
 * @example
 * if (!askAboutUpdates({ count: 3, hasPage: false, leave })) leave();
 */
export function askAboutUpdates(next: UpdatesQuestion): boolean {
  if (listeners.size === 0) return false;
  say(next);
  return true;
}
