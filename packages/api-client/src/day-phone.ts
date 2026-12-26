import { onlineManager, type QueryClient } from "@tanstack/react-query";

import { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
import { createDayLane } from "./day-lane";
import { withKeptAnswers, type KeptDay } from "./kept-answers";
import { createKeptRefresh } from "./kept-refresh";
import { STANDING_QUERY_KEY } from "./hooks/use-phone-standing";

/** The client of a phone that keeps its owner's weddings, and what goes on beside its pages. */
export interface PhoneClient {
  readonly client: ApiClient;
  /** Sends what waits, and takes from the pages what isn't to be read any more. Answers how to stop. */
  readonly start: () => () => void;
}

export interface PhoneOptions {
  /** What the client of a browser is made with. */
  readonly asked: ApiClientOptions;
  readonly queries: QueryClient;
}

/** Makes the client of a phone. An app hands it to its `ApiProvider`, so that a browser loads none of this. */
export type ConnectPhone = (options: PhoneOptions) => PhoneClient;

/**
 * A client that reads what the phone keeps when AMPM can't be reached (D-412), and makes the changes of a wedding's day
 * through the phone's own list (D-413).
 *
 *   export const DAY_PHONE = phoneOf(DAY_KEEPER);
 *   <ApiProvider phone={DAY_PHONE}>
 */
export const phoneOf =
  (day: KeptDay): ConnectPhone =>
  ({ asked, queries }) => {
    const { onOld, onReached } = createKeptRefresh(() => void queries.invalidateQueries());
    const onAnswered = (isAnswered: boolean): void => {
      asked.onAnswered?.(isAnswered);
      if (isAnswered) onReached();
    };
    const direct = createApiClient({ ...asked, onAnswered });
    const reads = withKeptAnswers(direct, day, { onOld, onSignedOut: day.signedOut });
    const lane = createDayLane({ client: reads, day, queries });
    const start = (): (() => void) => {
      const stop = lane.start();
      const lookAgain = () => void queries.invalidateQueries({ queryKey: STANDING_QUERY_KEY });
      const unwatch = onlineManager.subscribe(lookAgain);
      const unhear = day.subscribe((news) => {
        if (news.kind !== "gone") return lookAgain();
        const { projectId } = news;
        void queries.resetQueries({
          predicate: ({ queryKey }) => projectId === null || queryKey.includes(projectId),
        });
      });
      return () => {
        stop();
        unwatch();
        unhear();
      };
    };
    return { client: { ...reads, change: lane.make, held: day }, start };
  };
