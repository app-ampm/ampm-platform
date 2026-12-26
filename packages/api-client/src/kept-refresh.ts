/** How soon after one refresh another may follow: a page that never answers in time must not have every page asked for ever. */
export const REFRESH_GAP_MS = 30_000;

/** Has the pages read again after they showed what a phone keeps. */
export interface KeptRefresh {
  /** A page shows an answer that isn't AMPM's of now. */
  readonly onOld: () => void;
  /** AMPM answered something, so it can be reached. */
  readonly onReached: () => void;
}

/**
 * Pages that were answered from what the phone keeps look like any other to TanStack Query, so nothing reads them again
 * when the signal is back. This does, once AMPM answers.
 *
 * @example
 * const refresh = createKeptRefresh(() => void queryClient.invalidateQueries());
 */
export function createKeptRefresh(refresh: () => void, now: () => number = Date.now): KeptRefresh {
  let isOld = false;
  let last = -REFRESH_GAP_MS;
  return {
    onOld: () => {
      isOld = true;
    },
    onReached: () => {
      if (!isOld || now() - last < REFRESH_GAP_MS) return;
      isOld = false;
      last = now();
      refresh();
    },
  };
}
