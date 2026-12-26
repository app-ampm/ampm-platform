import {
  KEPT_WEDDINGS_PATH,
  keptPartsFor,
  keptPath,
  keptUnder,
  programmePath,
  readsProgrammes,
  taskPath,
  tasksSearch,
} from "@ampm/api-client";
import {
  addDays,
  indiaDay,
  keptWeddings,
  taskList,
  weddingFunctionList,
  weddingTravel,
  type KeptWedding,
} from "@ampm/core";

import { keepsWeddings } from "@/lib/day-store/keeps-weddings";

import { namedNow, readAhead, type Pull } from "./pull";
import { pullOwnWeddings } from "./pull-own-weddings";

/** As many of somebody's own tasks at one wedding as a phone asks for ahead. */
const TASKS_AHEAD = 50;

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
    const data = await readAhead(pull, keptPath(id, part));
    for (const path of under(pull, kept, part, data)) await readAhead(pull, path);
  }
}

/** The person's own open tasks at a wedding, each in full: a list is put together from them. */
async function pullTasks(pull: Pull, projectId: string): Promise<void> {
  const asked = tasksSearch({ who: "mine", projectId, state: "open", limit: TASKS_AHEAD });
  const mine = taskList.safeParse(await readAhead(pull, `/tasks${asked}`)).data;
  if (mine === undefined) return;
  const paths = mine.items.map(({ id }) => taskPath(id));
  await pull.keeper.keepOnlyTasks(projectId, paths);
  for (const path of paths) await readAhead(pull, path);
}

async function pullTeamWeddings(pull: Pull): Promise<void> {
  const named = await namedNow(pull, KEPT_WEDDINGS_PATH, keptWeddings);
  await pull.keeper.learn(pull.me.principal.userId, named);
  for (const kept of named.weddings) {
    await pullOne(pull, kept);
    await pullTasks(pull, kept.wedding.id);
  }
}

/**
 * Asks AMPM for everything the phone keeps of its owner's weddings (D-412), so that a page nobody opened yet is there
 * without a signal too: first which weddings, then each of them, one address after another so that the pages somebody is
 * reading don't wait. Of a family's own wedding, what they read of it (D-417). Ends quietly when the signal goes; the
 * next one starts again.
 *
 *   await pullWeddings({ api, keeper, me, signal, now: new Date() });
 */
export async function pullWeddings(pull: Pull): Promise<void> {
  if (!keepsWeddings(pull.me)) return;
  const isTeam = pull.me.principal.type === "staff";
  try {
    await (isTeam ? pullTeamWeddings(pull) : pullOwnWeddings(pull));
  } catch {
    // No signal, or signed out meanwhile: what was read so far is kept.
  }
}
