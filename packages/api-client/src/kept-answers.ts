import { onlineManager } from "@tanstack/react-query";
import { isAppError, type AppError, type ErrorCode } from "@ampm/core";
import { z } from "zod";

import type { ApiClient, RequestOptions } from "./client";

/** One reading of an address the app may keep the answer of. */
export interface KeptRead {
  /** What was last answered there, as it came; null where nothing is kept or may be read any more. */
  readonly last: { readonly data: unknown } | null;
  readonly answered: (data: unknown) => void;
  readonly refused: (error: AppError) => void;
}

/**
 * Where an app keeps what AMPM answered, for when there is no signal (D-412). It alone knows what it keeps, for whom and
 * for how long: `open` says null for every address it has nothing to do with. What it opened before somebody signed out
 * keeps nothing after.
 */
export interface KeptAnswers {
  readonly open: (path: string) => Promise<KeptRead | null>;
}

export interface KeptOptions {
  /** An answer from what is kept was shown: it is to be read again as soon as AMPM can be reached. */
  readonly onOld?: (() => void) | undefined;
}

/** How long a page waits for an answer while it has a kept one: a bad signal is worse than none. */
export const KEPT_PATIENCE_MS = 6_000;

/** No answer at all, or none while AMPM starts again. Any other failure is an answer of its own. */
const OUT_OF_REACH: readonly ErrorCode[] = ["network_error", "unavailable"];

const anything = z.unknown();

/**
 * A client whose reads fall back on what the app keeps when AMPM can't be reached. What is known to be out of reach isn't
 * asked for first. A kept answer that this version of the app can't read counts as none.
 *
 *   const client = withKeptAnswers(createApiClient(options), DAY_KEEPER);
 */
export function withKeptAnswers(
  client: ApiClient,
  kept: KeptAnswers,
  { onOld }: KeptOptions = {},
): ApiClient {
  async function read<T>(path: string, options: RequestOptions<T>): Promise<T> {
    const opened = await kept.open(path).catch(() => null);
    if (opened === null) return client.request(path, options);
    const held =
      options.isFresh || !opened.last ? null : options.schema.safeParse(opened.last.data);
    const old = held?.success ? { data: held.data } : null;
    const showOld = (shown: { readonly data: T }): T => {
      onOld?.();
      return shown.data;
    };
    if (old && !onlineManager.isOnline()) return showOld(old);
    let data: unknown;
    try {
      const patienceMs = old ? KEPT_PATIENCE_MS : options.patienceMs;
      data = await client.request(path, { ...options, schema: anything, patienceMs });
    } catch (error) {
      if (options.signal?.aborted || !isAppError(error)) throw error;
      if (!OUT_OF_REACH.includes(error.code)) opened.refused(error);
      else if (old) return showOld(old);
      throw error;
    }
    const answer = options.schema.parse(data);
    opened.answered(data);
    return answer;
  }

  const request = <T>(path: string, options: RequestOptions<T>): Promise<T> => {
    const isRead = options.method === undefined || options.method === "GET";
    const isTheirs = options.anonymous !== true && options.accessToken === undefined;
    return isRead && isTheirs ? read(path, options) : client.request(path, options);
  };
  return { ...client, request, get: (path, schema, signal) => request(path, { schema, signal }) };
}
