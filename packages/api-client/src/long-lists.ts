import type { InfiniteData, Query, QueryCache } from "@tanstack/react-query";

/** The pages of a list that are kept once nobody looks at it, and read again each time somebody comes back to it. */
const PAGES_KEPT = 5;
/** A longer list still on screen is read again only when it is older than this, in milliseconds, or was changed. */
const LONG_LIST_STALE_MS = 5 * 60_000;

interface ReadBefore {
  readonly data: unknown;
  readonly dataUpdatedAt: number;
  readonly isInvalidated: boolean;
}

const pagesOf = (data: unknown): InfiniteData<unknown> | null => {
  const list = data as Partial<InfiniteData<unknown>> | undefined;
  return Array.isArray(list?.pages) && Array.isArray(list.pageParams)
    ? (list as InfiniteData<unknown>)
    : null;
};

/** Whether a stale list is read again, whole, one page after the other, as somebody comes back to it. */
export function isReadAgain({ state }: { readonly state: ReadBefore }): boolean {
  const { data, dataUpdatedAt, isInvalidated } = state;
  if ((pagesOf(data)?.pages.length ?? 0) <= PAGES_KEPT || isInvalidated) return true;
  return Date.now() - dataUpdatedAt > LONG_LIST_STALE_MS;
}

/** Its first pages alone; what else was known of it (how old it is, whether it was changed) stays as it was. */
function keepFirstPages(query: Query): void {
  const list = pagesOf(query.state.data);
  if (!list || list.pages.length <= PAGES_KEPT) return;
  query.setState({
    data: {
      pages: list.pages.slice(0, PAGES_KEPT),
      pageParams: list.pageParams.slice(0, PAGES_KEPT),
    },
  });
}

/**
 * Lets go of the far pages of every list that nobody looks at any more: whoever comes back starts at its top. Not for
 * an app that holds what was read for when there is no signal.
 */
export function letGoOfFarPages(cache: QueryCache): void {
  cache.subscribe(({ type, query }) => {
    if (type === "observerRemoved" && query.getObserversCount() === 0) keepFirstPages(query);
  });
}
