import { act } from "@testing-library/react-native";
import { notifyManager, type Query, type QueryClient } from "@tanstack/react-query";

/*
 * A fake API answers at once, yet a page that reads several things is drawn once for each. On a quick machine all of them
 * are in before a test looks again; on a slow one it can look between two: what it finds is replaced under its hands, or
 * what stands beside it is not there yet. So whatever a test waits for is handed over once the page has come to rest.
 */

/** How many turns without news a page may take while it still waits: an answer needs a few, one that is held back never comes. */
const TURNS_FOR_AN_ANSWER = 10;
/** A page that is never at rest is handed over as it is. */
const MOST_TURNS = 200;

const clients = new Set<QueryClient>();

/** Counts the pages that read through this client among those a test waits for. */
export function settleWith(client: QueryClient): QueryClient {
  clients.add(client);
  return client;
}

/** On the page: one that is gone may wait for ever. */
const isShown = (query: Query): boolean => query.getObserversCount() > 0;
const isWaiting = (client: QueryClient): boolean =>
  client.isFetching({ predicate: isShown }) > 0 || client.isMutating() > 0;

/** A clock that a test moves by hand has no turns of its own. */
const isClockHeld = (): boolean => "clock" in setTimeout || "_isMockFunction" in setTimeout;

/** Lets the page hear every answer there is so far. */
const turn = (): Promise<void> =>
  act(() => new Promise<void>((heard) => notifyManager.schedule(heard)));

/**
 * Lets a page come to rest: until a turn brings no news and nothing asked for or sent is on its way. It counts turns, not
 * seconds, so a slow machine gives the same page as a quick one.
 */
export async function settled(): Promise<void> {
  if (clients.size === 0 || isClockHeld()) return;
  const all = [...clients];
  let news = 0;
  const hear = ({ type }: { readonly type: string }): void => {
    if (type === "added" || type === "updated") news += 1;
  };
  const stops = all.flatMap((client) => [
    client.getQueryCache().subscribe(hear),
    client.getMutationCache().subscribe(hear),
  ]);
  let quiet = 0;
  for (let turns = 0; turns < MOST_TURNS; turns += 1) {
    const before = news;
    await turn();
    quiet = news === before ? quiet + 1 : 0;
    if (quiet >= (all.some(isWaiting) ? TURNS_FOR_AN_ANSWER : 1)) break;
  }
  stops.forEach((stop) => stop());
}
