/** How long the app waits for something to show, and for a change to be made; then it says that there is no signal (D-463). */
export const READ_PATIENCE_MS = 20_000;
export const CHANGE_PATIENCE_MS = 60_000;
/** For a file, which is as long on its way as the signal makes it. */
export const UPLOAD_PATIENCE_MS = 5 * 60_000;
/** Where the upload tells how far it is: as long as nothing of it moves. */
export const UPLOAD_STALL_MS = 60_000;

/** How long a phone that keeps its owner's weddings waits for an answer: a bad signal is worse than none. */
export const KEPT_PATIENCE_MS = 6_000;

/**
 * Whichever is first: an answer, or null once `ms` have passed.
 *
 * @example
 * await within(1_500, day.unsent()); // null when the phone's file doesn't answer
 */
export async function within<Answer>(ms: number, asked: Promise<Answer>): Promise<Answer | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const over = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([asked, over]);
  } finally {
    clearTimeout(timer);
  }
}
