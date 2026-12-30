import {
  useQueryClient,
  type Query,
  type QueryCacheNotifyEvent,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";

import { isUnanswered } from "./unanswered";

/** By then a page that has words of its own for what failed has said them. */
const SAID_BY_THEN_MS = 600;

/** What the pages say themselves went wrong, by the very error. */
export interface ToldErrors {
  /** Notes an error as shown, until the function it returns is called. */
  readonly tell: (error: unknown) => () => void;
}

interface MissingReads extends ToldErrors {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getIsMissing: () => boolean;
  /** The page that shows now. */
  readonly at: (page: string) => void;
  readonly readAgain: () => void;
  /** Listens to what is read, until the function it returns is called. */
  readonly start: () => () => void;
}

/** A read that got no answer and has nothing to show; one that was refused is absent, which is no failure. */
function isMissed({ state }: Query): boolean {
  return state.status === "error" && state.data === undefined && isUnanswered(state.error);
}

/**
 * Knows what a page asked for and didn't get while nothing on the page says so: a list to choose from that would look
 * empty, a card that would not be there. Each belongs to the page that showed as it failed.
 */
export function createMissingReads(queries: QueryClient): MissingReads {
  const failed = new Map<Query, string>();
  const told = new Map<unknown, number>();
  const listeners = new Set<() => void>();
  let page = "";
  let isMissing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const unsaid = (): Query[] =>
    [...failed].flatMap(([query, on]) =>
      on === page && query.isActive() && isMissed(query) && !told.has(query.state.error)
        ? [query]
        : [],
    );
  const look = (): void => {
    const next = unsaid().length > 0;
    if (next === isMissing) return;
    isMissing = next;
    listeners.forEach((listener) => listener());
  };
  const lookSoon = (): void => {
    clearTimeout(timer);
    timer = setTimeout(look, SAID_BY_THEN_MS);
  };
  const heard = ({ query, type }: QueryCacheNotifyEvent): void => {
    if (type === "removed" || query.state.data !== undefined) {
      if (failed.delete(query)) look();
      return;
    }
    const isAskedHere = type === "observerAdded" || !failed.has(query);
    if (isMissed(query) && isAskedHere) failed.set(query, page);
    if (failed.has(query)) lookSoon();
  };

  return {
    tell: (error) => {
      told.set(error, (told.get(error) ?? 0) + 1);
      look();
      return () => {
        const others = (told.get(error) ?? 1) - 1;
        if (others > 0) told.set(error, others);
        else told.delete(error);
        lookSoon();
      };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getIsMissing: () => isMissing,
    at: (next) => {
      page = next;
      look();
    },
    readAgain: () => {
      const these = new Set(unsaid());
      void queries.refetchQueries({ predicate: (query) => these.has(query) });
    },
    start: () => {
      const stop = queries.getQueryCache().subscribe(heard);
      return () => {
        clearTimeout(timer);
        stop();
      };
    },
  };
}

/**
 * Whether part of the page didn't load while nothing on it says so, and the way to have it read again. `told` goes
 * round the pages, whose own error states say through it which failures they show.
 *
 * @example
 * const missing = useMissingReads(usePathname());
 * <ToldErrorsContext value={missing.told}>…</ToldErrorsContext>
 */
export function useMissingReads(page: string) {
  const queries = useQueryClient();
  const reads = useMemo(() => createMissingReads(queries), [queries]);
  useEffect(() => reads.start(), [reads]);
  // Before the effects of a page that opens, which ask for what it shows.
  useLayoutEffect(() => reads.at(page), [reads, page]);
  const isMissing = useSyncExternalStore(reads.subscribe, reads.getIsMissing, () => false);
  return { isMissing, readAgain: reads.readAgain, told: reads as ToldErrors };
}

/**
 * Reads everything the open pages show again, whatever its age: for a page that is pulled down. It ends once all of it
 * has been answered.
 *
 * @example
 * const readAgain = useReadPagesAgain();
 * await readAgain();
 */
export function useReadPagesAgain(): () => Promise<void> {
  const queries = useQueryClient();
  return useCallback(() => queries.refetchQueries({ type: "active" }), [queries]);
}
