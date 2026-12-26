import { z } from "zod";

import {
  isUnanswered,
  KEPT_WEDDINGS_PATH,
  keptPartsFor,
  keptPath,
  keptUnder,
  programmePath,
  readsProgrammes,
  taskPath,
  tasksSearch,
  type ApiClient,
} from "@ampm/api-client";
import {
  addDays,
  indiaDay,
  isAppError,
  keptWeddings,
  taskList,
  weddingFunctionList,
  weddingTravel,
  type ErrorCode,
  type KeptWedding,
  type KeptWeddings,
  type MeResponse,
} from "@ampm/core";

import { keepsWeddings, type DayKeeper } from "@/lib/day-store/day-keeper";

/** As many of somebody's own tasks at one wedding as a phone asks for ahead. */
const TASKS_AHEAD = 50;

/** The keeper takes each answer as it comes; what it says is read by the page that shows it. */
const anything = z.unknown();

export interface Pull {
  readonly api: ApiClient;
  readonly keeper: Pick<DayKeeper, "learn" | "keepOnlyParts" | "keepOnlyTasks">;
  readonly me: MeResponse;
  readonly signal: AbortSignal;
  readonly now: Date;
}

/** Reads one address for the keeper. A refusal is the keeper's to take in; without an answer the pull is over. */
async function read({ api, signal }: Pull, path: string): Promise<unknown> {
  try {
    return await api.request(path, { schema: anything, isFresh: true, signal });
  } catch (error) {
    if (signal.aborted || isUnanswered(error)) throw error;
    return null;
  }
}

/** What is read under one part of a wedding, from what the part itself answered. */
function under(pull: Pull, kept: KeptWedding, part: string, data: unknown): readonly string[] {
  const { id } = kept.wedding;
  if (part === "/travel") {
    const arrivals = `${keptPath(id, part)}/arrivals`;
    return arrivalDays(data, kept, pull.now).map((date) => `${arrivals}?date=${date}`);
  }
  if (part !== "/functions" || !readsProgrammes(pull.me)) return [];
  const functions = weddingFunctionList.safeParse(data).data?.items ?? [];
  return functions
    .filter(({ status }) => status !== "cancelled")
    .map((fn) => programmePath(id, fn.id));
}

/** The days of the arrivals page a phone may be asked for: yesterday's, for the flight that lands after midnight, on. */
function arrivalDays(travel: unknown, { until }: KeptWedding, now: Date): readonly string[] {
  const journeys = weddingTravel.safeParse(travel).data?.journeys ?? [];
  const from = addDays(indiaDay(now), -1);
  const coming = journeys.filter(({ direction, date }) => direction === "arrival" && date >= from);
  return [...new Set(coming.map(({ date }) => date))].filter((date) => date <= until).sort();
}

async function pullOne(pull: Pull, kept: KeptWedding): Promise<void> {
  const { id } = kept.wedding;
  // A part that was theirs yesterday, or that is switched off since, is asked for no more and so never refused.
  await pull.keeper.keepOnlyParts(id, keptUnder(id, pull.me));
  for (const part of keptPartsFor(pull.me)) {
    const data = await read(pull, keptPath(id, part));
    for (const path of under(pull, kept, part, data)) await read(pull, path);
  }
}

const NONE: KeptWeddings = { weddings: [], closesAfterHours: 1, signInEndsAt: null };

const NOT_THEIRS: readonly ErrorCode[] = ["not_found", "forbidden"];

/** The weddings to keep now: none at all where AMPM says that this isn't theirs to ask; any other answer says nothing. */
async function namedNow(api: ApiClient, signal: AbortSignal): Promise<KeptWeddings> {
  try {
    return await api.request(KEPT_WEDDINGS_PATH, { schema: keptWeddings, signal });
  } catch (error) {
    if (!signal.aborted && isAppError(error) && NOT_THEIRS.includes(error.code)) return NONE;
    throw error;
  }
}

/** The person's own open tasks at a wedding, each in full: a list is put together from them. */
async function pullTasks(pull: Pull, projectId: string): Promise<void> {
  const asked = tasksSearch({ who: "mine", projectId, state: "open", limit: TASKS_AHEAD });
  const mine = taskList.safeParse(await read(pull, `/tasks${asked}`)).data;
  if (mine === undefined) return;
  const paths = mine.items.map(({ id }) => taskPath(id));
  await pull.keeper.keepOnlyTasks(projectId, paths);
  for (const path of paths) await read(pull, path);
}

/**
 * Asks AMPM for everything the phone keeps of its owner's weddings (D-412), so that a page nobody opened yet is there
 * without a signal too: first which weddings, then each of them, one address after another so that the pages somebody is
 * reading don't wait. Ends quietly when the signal goes; the next one starts again.
 *
 *   await pullWeddings({ api, keeper, me, signal, now: new Date() });
 */
export async function pullWeddings(pull: Pull): Promise<void> {
  const { api, keeper, me, signal } = pull;
  if (!keepsWeddings(me)) return;
  try {
    const named = await namedNow(api, signal);
    await keeper.learn(me.principal.userId, named);
    for (const kept of named.weddings) {
      await pullOne(pull, kept);
      await pullTasks(pull, kept.wedding.id);
    }
  } catch {
    // No signal, or signed out meanwhile: what was read so far is kept.
  }
}
