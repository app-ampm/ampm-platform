import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import { isReadAgain } from "../long-lists";

/** One page of a cursor-paginated list: its items and the cursor for the next page (null at the end). */
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

/** Options shared by the cursor-list hooks. */
export interface CursorListOptions {
  /** False disables the query (e.g. a role that may not read the list), like `useQuery`'s `enabled`. */
  readonly enabled?: boolean | undefined;
  /**
   * Keep the previously loaded list on screen while a CHANGED query key refetches, instead of dropping to
   * the pending state — so a live-applied filter/search refines the list in place rather than flashing a
   * skeleton. A fresh key with no previous data still shows the pending state (first load is not masked).
   */
  readonly keepPreviousData?: boolean | undefined;
  /** How often to ask again, in milliseconds, for a list counted in a menu that stays on screen. */
  readonly refetchInterval?: number | undefined;
  /** How long, in milliseconds, what was read may be shown again without asking; the client's own when left out. */
  readonly staleTime?: number | undefined;
}

/** A cursor-paginated list flattened for the UI: the loaded items plus the load-more affordances. */
export interface CursorListResult<T> {
  readonly items: readonly T[];
  readonly isPending: boolean;
  /** The **first** page failed to load (nothing is on screen) — show the full error state. */
  readonly isError: boolean;
  readonly error: Error | null;
  /**
   * It could not be read before, whatever it does now. A list that failed is asked for again by every part of a page
   * that starts to read it, and is pending again meanwhile: a page that waits for it must not go back to waiting.
   */
  readonly hasFailed: boolean;
  readonly refetch: () => void;
  /** Another page is available beyond the loaded ones. */
  readonly hasMore: boolean;
  /** Fetch and append the next page. */
  readonly loadMore: () => void;
  /** The next page is loading. */
  readonly isLoadingMore: boolean;
  /** A **load-more** attempt failed while loaded pages are still shown — surface a retry on the footer. */
  readonly loadMoreError: boolean;
}

/**
 * The same list with its first page beside it, for a list whose pages carry something about all of its rows (what a
 * report adds up to). Null until the first page is there.
 *
 *   const { first, ...rows } = useCursorPages([...REPORTS_QUERY_KEY, "budgets"], fetchPage);
 *   first?.summary.received;
 */
export function useCursorPages<T, Page extends CursorPage<T>>(
  queryKey: readonly unknown[],
  fetchPage: (cursor: string | undefined, signal: AbortSignal) => Promise<Page>,
  options: CursorListOptions = {},
): CursorListResult<T> & { readonly first: Page | null } {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval ?? false,
    refetchOnMount: isReadAgain,
    refetchOnWindowFocus: isReadAgain,
    ...(options.staleTime === undefined ? {} : { staleTime: options.staleTime }),
    // Hold the last list while a changed key loads (filter/search), like useQuery's keepPreviousData; the
    // first load of a key (no previous pages) still shows the pending state.
    ...(options.keepPreviousData ? { placeholderData: keepPreviousData } : {}),
  });
  const pages = query.data?.pages ?? [];
  return {
    first: pages[0] ?? null,
    items: pages.flatMap((page) => page.items),
    isPending: query.isPending,
    // Only the initial load failing (no page loaded) is a full-list error. A failed `fetchNextPage`
    // keeps the loaded pages in `data` and merely flips `isError`, so passing that through would wipe a
    // list that is already on screen — it is surfaced as `loadMoreError` on the footer instead.
    isError: query.isLoadingError,
    error: query.error,
    hasFailed: query.errorUpdateCount > 0,
    refetch: () => void query.refetch(),
    hasMore: query.hasNextPage,
    loadMore: () => void query.fetchNextPage(),
    isLoadingMore: query.isFetchingNextPage,
    loadMoreError: query.isFetchNextPageError,
  };
}

/**
 * A cursor-paginated list backed by `useInfiniteQuery`: it keeps the loaded pages, flattens their items,
 * and exposes `hasMore` / `loadMore` / `isLoadingMore` for a "Load more" footer. The CRM list hooks
 * (`useLeads`, `useAccounts`, `usePayments`) delegate here so every list paginates the same way. Invalidating
 * the query key refetches the loaded pages in place (the mutations keep using the same prefix).
 *
 *   const leads = useCursorList<LeadView>(
 *     [...LEADS_QUERY_KEY, query],
 *     (cursor, signal) => api.get(leadsPath({ ...query, cursor }), leadPage, signal),
 *   );
 */
export function useCursorList<T>(
  queryKey: readonly unknown[],
  fetchPage: (cursor: string | undefined, signal: AbortSignal) => Promise<CursorPage<T>>,
  options: CursorListOptions = {},
): CursorListResult<T> {
  const { first: _first, ...list } = useCursorPages<T, CursorPage<T>>(queryKey, fetchPage, options);
  return list;
}
