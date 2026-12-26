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
