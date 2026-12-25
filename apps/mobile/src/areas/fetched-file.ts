import { useEffect, useSyncExternalStore } from "react";

export interface FetchedFile<Parts> {
  /** What is in the file, once it has come. */
  readonly getState: () => Parts | "waiting" | "failed";
  readonly subscribe: (listener: () => void) => () => void;
  /** Fetches it, once however often it is asked, and is done when it has come. It never throws. */
  readonly preload: () => Promise<void>;
}

/**
 * A file of the app that a browser fetches when it is needed: what has come of it, for every place that uses it, and
 * the one request for it.
 *
 *   const teamsFile = fetchedFile(() => import("./team/base"));
 */
export function fetchedFile<Parts>(load: () => Promise<Parts>): FetchedFile<Parts> {
  let state: Parts | "waiting" | "failed" = "waiting";
  let asked: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const settle = (next: Parts | "failed"): void => {
    state = next;
    for (const listener of listeners) listener();
  };
  /** A failure nobody is looking at is forgotten, so the page asks afresh once it is opened. */
  function forget(): void {
    asked = null;
    if (listeners.size > 0) settle("failed");
  }
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    preload() {
      asked ??= load().then(settle, forget);
      return asked;
    },
  };
}

/**
 * What is in a fetched file, for what is not a component to draw (`splitArea` has those). Null until it is here, and
 * it is asked for only where it is wanted.
 *
 *   const teamMenuAt = useFetchedFile(teamsFile, hasTeamLook(me))?.teamMenuAt;
 */
export function useFetchedFile<Parts>(
  { getState, preload, subscribe }: FetchedFile<Parts>,
  isWanted: boolean,
): Exclude<Parts, string> | null {
  const state = useSyncExternalStore(subscribe, getState, getState);
  useEffect(() => {
    if (isWanted) void preload();
  }, [isWanted, preload]);
  return typeof state === "string" ? null : (state as Exclude<Parts, string>);
}
