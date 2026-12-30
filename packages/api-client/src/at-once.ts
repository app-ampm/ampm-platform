import {
  notifyManager,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

/** The changes of one list that are on their way together, and what its pages held before them. */
interface OnTheirWay {
  before: Map<string, readonly [QueryKey, unknown]>;
  puts: (() => void)[];
}

const CHANGES = new WeakMap<QueryClient, Map<string, OnTheirWay>>();

function changesOf(queries: QueryClient): Map<string, OnTheirWay> {
  const changes = CHANGES.get(queries) ?? new Map<string, OnTheirWay>();
  CHANGES.set(queries, changes);
  return changes;
}

const heldNow = (queries: QueryClient, queryKey: QueryKey): OnTheirWay["before"] =>
  new Map(queries.getQueriesData({ queryKey }).map((held) => [JSON.stringify(held[0]), held]));

/**
 * Puts a change on what the pages have read and then sends it, so that a press shows at once; a change that isn't made
 * is taken off again, and only that one of those on their way together (D-464). `put` may run more than once, each time
 * on the pages as they were without it. What is being read just then is let go of, since it is from before the change:
 * have `queryKey` read again once this has ended, either way.
 *
 * @example
 * mutationFn: () => atOnce(queries, SAVED_HOTELS_QUERY_KEY, () => showSaved(queries, id), () => api.request(…)),
 * onSettled: () => readAgain(queries, SAVED_HOTELS_QUERY_KEY),
 */
export async function atOnce<Answer>(
  queries: QueryClient,
  queryKey: QueryKey,
  put: () => void,
  send: () => Promise<Answer>,
): Promise<Answer> {
  await queries.cancelQueries({ queryKey });
  const changes = changesOf(queries);
  const list = JSON.stringify(queryKey);
  const together: OnTheirWay = changes.get(list) ?? { before: new Map(), puts: [] };
  changes.set(list, together);
  // What was read since the first of them is as it was read.
  together.before = new Map([...heldNow(queries, queryKey), ...together.before]);
  together.puts.push(put);
  put();

  const end = (isMade: boolean): void => {
    together.puts = together.puts.filter((other) => other !== put);
    if (together.puts.length === 0) changes.delete(list);
    if (together.puts.length === 0 && isMade) return;
    notifyManager.batch(() => {
      together.before.forEach(([key, data]) => queries.setQueryData(key, data));
      if (isMade) {
        put();
        together.before = heldNow(queries, queryKey);
      }
      together.puts.forEach((other) => other());
    });
  };
  try {
    const answer = await send();
    end(true);
    return answer;
  } catch (error) {
    end(false);
    throw error;
  }
}

/**
 * Has the pages under `queryKey` read again after a change shown at once. While another one is on its way it waits for
 * that one's end: an answer from before it would take it off the screen for a moment.
 */
export async function readAgain(queries: QueryClient, queryKey: QueryKey): Promise<void> {
  if (changesOf(queries).has(JSON.stringify(queryKey))) return;
  await queries.invalidateQueries({ queryKey });
}

/** A list read page by page, with each of its lines changed, or left out where `change` gives null. */
export function withLines<Line, Page extends { readonly items: readonly Line[] }>(
  list: InfiniteData<Page>,
  change: (line: Line) => Line | null,
): InfiniteData<Page> {
  const linesOf = ({ items }: Page) => items.map(change).filter((line) => line !== null);
  return { ...list, pages: list.pages.map((page) => ({ ...page, items: linesOf(page) })) };
}
