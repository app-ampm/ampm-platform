import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import { within } from "./patience";

/** How often AMPM is asked again while it gives no answer. */
export const CONNECTION_CHECK_MS = 5_000;

/** A page being left takes its requests with it, which says nothing of the connection: by now it is gone. */
export const CONNECTION_DOUBT_MS = 400;

/** No answer by then is none: on a stalled connection a question neither comes back nor fails. */
const ANSWER_PATIENCE_MS = 10_000;

/** Watches the connection to AMPM. */
export interface ConnectionWatch {
  /**
   * A request was answered: AMPM can be reached. Or it was not: ask AMPM itself, and again every few
   * seconds until it answers.
   */
  readonly heard: (isAnswered: boolean) => void;
  /** Stops asking, until a request goes unanswered again. */
  readonly stop: () => void;
}

/**
 * A browser says when it loses its connection and when it finds it again, and TanStack Query listens; a
 * phone's app hears nothing. So once a request gets no answer the watch asks AMPM itself (`ask`: any
 * answer will do), and only when that goes unanswered too is the app offline: one request's own trouble
 * never says "No signal". It goes on asking until AMPM answers, and then the pages read again.
 *
 * @example
 * const watch = createConnectionWatch(() => fetch(`${baseUrl}/health`));
 * createApiClient({ baseUrl, onAnswered: watch.heard });
 */
export function createConnectionWatch(ask: () => Promise<unknown>): ConnectionWatch {
  /** The doubt being looked into; an answer that comes after it was stopped is nobody's. */
  let current: object | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const isBack = (): void => {
    current = null;
    clearTimeout(timer);
    onlineManager.setOnline(true);
  };

  const check = (doubt: object): void => {
    const answered = ask().then(
      () => true,
      () => false,
    );
    void within(ANSWER_PATIENCE_MS, answered).then((isAnswered) => {
      if (current !== doubt) return;
      if (isAnswered) return isBack();
      onlineManager.setOnline(false);
      timer = setTimeout(() => check(doubt), CONNECTION_CHECK_MS);
    });
  };

  return {
    heard: (isAnswered) => {
      if (isAnswered) isBack();
      if (isAnswered || current !== null) return;
      const doubt = {};
      current = doubt;
      timer = setTimeout(() => check(doubt), CONNECTION_DOUBT_MS);
    },
    // Nobody asks any more, so nobody could say it came back: it is taken to be there, as at the start.
    stop: () => {
      if (current !== null) isBack();
    },
  };
}

/**
 * Whether AMPM can be reached, as the browser or the app's connection watch last heard; true until one of
 * them says otherwise.
 *
 * @example
 * const isOnline = useIsOnline();
 * return isOnline ? null : <OfflineBanner />;
 */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    onlineManager.subscribe,
    () => onlineManager.isOnline(),
    () => true,
  );
}
