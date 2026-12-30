import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * Puts a change on what the pages have read and then sends it, so that a press shows at once; a change that isn't made
 * is taken off again (D-464). What is being read just then is let go of, since it is from before the change: have
 * `queryKey` read again once this has ended, either way.
 *
 * @example
 * mutationFn: () => atOnce(queries, SAVED_HOTELS_QUERY_KEY, () => showSaved(queries, id), () => api.request(…)),
 * onSettled: () => queries.invalidateQueries({ queryKey: SAVED_HOTELS_QUERY_KEY }),
 */
export async function atOnce<Answer>(
  queries: QueryClient,
  queryKey: QueryKey,
  put: () => void,
  send: () => Promise<Answer>,
): Promise<Answer> {
  await queries.cancelQueries({ queryKey });
  const before = queries.getQueriesData({ queryKey });
  put();
  try {
    return await send();
  } catch (error) {
    before.forEach(([key, data]) => queries.setQueryData(key, data));
    throw error;
  }
}

/** A list read page by page, with each of its lines changed, or left out where `change` gives null. */
export function withLines<Line, Page extends { readonly items: readonly Line[] }>(
  list: InfiniteData<Page>,
  change: (line: Line) => Line | null,
): InfiniteData<Page> {
  const linesOf = ({ items }: Page) => items.map(change).filter((line) => line !== null);
  return { ...list, pages: list.pages.map((page) => ({ ...page, items: linesOf(page) })) };
}
