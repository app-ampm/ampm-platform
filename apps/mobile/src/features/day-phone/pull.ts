import { z } from "zod";

import { isUnanswered, type ApiClient } from "@ampm/api-client";
import { isAppError, type ErrorCode, type MeResponse } from "@ampm/core";

import type { DayKeeper } from "@/lib/day-store/day-keeper";

/** The keeper takes each answer as it comes; what it says is read by the page that shows it. */
const anything = z.unknown();

/** One round of asking AMPM for everything a phone keeps. */
export interface Pull {
  readonly api: ApiClient;
  readonly keeper: Pick<DayKeeper, "learn" | "keepOnlyParts" | "keepOnlyTasks">;
  readonly me: MeResponse;
  readonly signal: AbortSignal;
  readonly now: Date;
}

/** Reads one address for the keeper. A refusal is the keeper's to take in; without an answer the pull is over. */
export async function readAhead({ api, signal }: Pull, path: string): Promise<unknown> {
  try {
    return await api.request(path, { schema: anything, isFresh: true, signal });
  } catch (error) {
    if (signal.aborted || isUnanswered(error)) throw error;
    return null;
  }
}

/** A phone that has no wedding to keep. */
const NONE = { weddings: [], closesAfterHours: 1, signInEndsAt: null };

const NOT_THEIRS: readonly ErrorCode[] = ["not_found", "forbidden"];

/** The weddings to keep now: none at all where AMPM says that this isn't theirs to ask; any other answer says nothing. */
export async function namedNow<T>(
  { api, signal }: Pull,
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    return await api.request(path, { schema, signal });
  } catch (error) {
    if (signal.aborted || !isAppError(error) || !NOT_THEIRS.includes(error.code)) throw error;
    return schema.parse(NONE);
  }
}
