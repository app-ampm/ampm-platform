/** How soon after a change failed the words about it come up: a page says so as soon as it hears. */
const SAID_WITHIN_MS = 250;

/** What the toasts ask about the changes a page sends. */
export interface ToastChanges {
  /** The change that failed just now, which a problem coming up now is about; null for none. */
  readonly failed: () => string | null;
  /** Told of each change AMPM made, until the returned function is called. */
  readonly onMade: (listener: (change: string) => void) => () => void;
}

export interface ChangeWatch extends ToastChanges {
  /** A change, by its method and address, and whether AMPM made it. */
  readonly heard: (change: string, isMade: boolean) => void;
}

/**
 * Lets "Could not save your note" go once the note is saved: many a save says nothing when it went through, and the
 * old words would stand over it as if it had failed again. What did not go through on a second row stays, since that
 * is a change of its own. The app gives it to both providers:
 *
 *   const changes = createChangeWatch();
 *   <ApiProvider onChange={changes.heard} …><ToastProvider changes={changes}>…</ToastProvider></ApiProvider>
 */
export function createChangeWatch(now: () => number = Date.now): ChangeWatch {
  const listeners = new Set<(change: string) => void>();
  let last: { readonly change: string; readonly at: number } | null = null;
  return {
    heard: (change, isMade) => {
      if (isMade) listeners.forEach((listener) => listener(change));
      else last = { change, at: now() };
    },
    failed: () => (last && now() - last.at <= SAID_WITHIN_MS ? last.change : null),
    onMade: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
