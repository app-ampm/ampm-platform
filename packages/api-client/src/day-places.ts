import {
  isKind,
  taskDetail,
  taskList,
  weddingCheckIns,
  weddingIncidents,
  weddingReadiness,
  weddingRoster,
  weddingRunOfShow,
  weddingTravel,
  withArrivalMarked,
  withCheckMarked,
  withCueMoved,
  withCuesShifted,
  withGuestsIn,
  withIncidentChanged,
  withShiftMoved,
  withTaskMoved,
  type DayPerson,
  type PhoneChange,
  type TaskDetail,
  type TaskList,
  type TaskMoved,
  type TaskSummary,
  type TeamToday,
  type WeddingCheckIns,
  type WeddingIncidents,
  type WeddingReadiness,
  type WeddingRoster,
  type WeddingRunOfShow,
  type WeddingTravel,
} from "@ampm/core";
import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import type { ZodType } from "zod";

import { withLines } from "./at-once";
import {
  checkInsKey,
  functionsKey,
  incidentsKey,
  LATE_QUERY_KEY,
  readinessKey,
  roomingKey,
  rosterKey,
  runOfShowKey,
  taskKey,
  TASKS_QUERY_KEY,
  TEAM_TODAY_QUERY_KEY,
  travelKey,
} from "./hooks/wedding-keys";
import type { WaitingChanges } from "./kept-answers";
import { isOneTask, weddingAt } from "./kept-paths";
import { readLeniently } from "./read-answer";

/*
 * Where a change made on a phone shows before AMPM has it (D-413): on what is read at an address, on the pages already
 * open, and what is read again once AMPM has decided it.
 */

type Put<Data> = (data: Data, change: PhoneChange, by: DayPerson) => Data;

const onReadiness: Put<WeddingReadiness> = (data, change, by) =>
  isKind(change, "check_mark") ? withCheckMarked(data, change, by.name) : data;
const onSheets: Put<WeddingRunOfShow> = (data, change) => {
  if (isKind(change, "cues_shift")) return withCuesShifted(data, change);
  return isKind(change, "cue_move") ? withCueMoved(data, change) : data;
};
const onRoster: Put<WeddingRoster> = (data, change) =>
  isKind(change, "shift_move") ? withShiftMoved(data, change) : data;
const onToday = (today: TeamToday, change: PhoneChange): TeamToday => ({
  weddings: today.weddings.map((each) =>
    isKind(change, "shift_move") ? withShiftMoved(each, change) : each,
  ),
});
const isOfSheets = (kind: PhoneChange["kind"]): boolean =>
  kind === "cue_move" || kind === "cues_shift";
const onIncidents: Put<WeddingIncidents> = (data, change, by) =>
  isKind(change, "incident_report", "incident_note", "incident_move", "incident_give")
    ? withIncidentChanged(data, change, by)
    : data;
const onTravel: Put<WeddingTravel> = (data, change) =>
  isKind(change, "arrival_mark") ? withArrivalMarked(data, change) : data;
const onCheckIns: Put<WeddingCheckIns> = (data, change, by) =>
  isKind(change, "guests_in") ? withGuestsIn(data, change, by.name) : data;
const onTask: Put<TaskDetail> = (data, change) =>
  isKind(change, "task_move") ? withTaskMoved(data, change) : data;
const onTasks: Put<TaskList> = (data, change) =>
  isKind(change, "task_move")
    ? { ...data, items: data.items.map((task) => withTaskMoved(task, change)) }
    : data;

/** Puts changes on an answer as it came; one of another shape is left as it is. */
const placed =
  <Data>(schema: ZodType<Data>, put: Put<Data>) =>
  (data: unknown, changes: readonly PhoneChange[], by: DayPerson): unknown => {
    const read = readLeniently(schema, data);
    if (!read.success) return data;
    return changes.reduce((now, change) => put(now, change, by), read.data);
  };

const ON_TASK = placed(taskDetail, onTask);
const ON_TASKS = placed(taskList, onTasks);
const OF_A_WEDDING = [
  { part: "/readiness", put: placed(weddingReadiness, onReadiness) },
  { part: "/run-of-show", put: placed(weddingRunOfShow, onSheets) },
  { part: "/roster", put: placed(weddingRoster, onRoster) },
  { part: "/incidents", put: placed(weddingIncidents, onIncidents) },
  { part: "/travel", put: placed(weddingTravel, onTravel) },
  { part: "/check-ins", put: placed(weddingCheckIns, onCheckIns) },
] as const;

/**
 * An answer with what waits to be sent on it.
 *
 * @example
 * answerWith("/tasks/0192…", task, { changes, by }); // the task, done
 */
export function answerWith(
  path: string,
  data: unknown,
  { changes, by }: Pick<WaitingChanges, "changes" | "by">,
): unknown {
  if (changes.length === 0) return data;
  if (isOneTask(path)) return ON_TASK(data, changes, by);
  if (path === "/tasks" || path.startsWith("/tasks?")) return ON_TASKS(data, changes, by);
  const place = OF_A_WEDDING.find(({ part }) => path.endsWith(part));
  const here = changes.filter(({ projectId }) => projectId === weddingAt(path));
  return place && here.length > 0 ? place.put(data, here, by) : data;
}

/** Shows a task as moved on what the pages have read already. */
export function showTaskMoved(queries: QueryClient, move: TaskMoved): void {
  queries.setQueryData<TaskDetail>(
    taskKey(move.recordId),
    (old) => old && withTaskMoved(old, move),
  );
  queries.setQueriesData<InfiniteData<TaskList>>(
    { queryKey: [...TASKS_QUERY_KEY, "list"] },
    (old) => old && withLines<TaskSummary, TaskList>(old, (task) => withTaskMoved(task, move)),
  );
}

/** Shows a change on what the pages have read already, at once. */
export function showChange(queries: QueryClient, change: PhoneChange, by: DayPerson): void {
  const { projectId } = change;
  const show = <Data>(queryKey: QueryKey, put: Put<Data>): void => {
    queries.setQueryData<Data>(queryKey, (old) => old && put(old, change, by));
  };
  if (change.kind === "check_mark") return show(readinessKey(projectId), onReadiness);
  if (isOfSheets(change.kind)) return show(runOfShowKey(projectId), onSheets);
  if (change.kind === "shift_move") {
    show(rosterKey(projectId), onRoster);
    return show(TEAM_TODAY_QUERY_KEY, onToday);
  }
  if (change.kind === "guests_in") return show(checkInsKey(projectId), onCheckIns);
  if (change.kind === "arrival_mark") return show([...travelKey(projectId), "all"], onTravel);
  if (change.kind === "task_move") return showTaskMoved(queries, change);
  show(incidentsKey(projectId), onIncidents);
}

/** What says something else once AMPM has a change of one of these kinds. */
function keysOf(kind: PhoneChange["kind"], projectId: string): readonly QueryKey[] {
  if (kind === "check_mark") {
    return [readinessKey(projectId), functionsKey(projectId), LATE_QUERY_KEY];
  }
  if (isOfSheets(kind)) return [runOfShowKey(projectId), TEAM_TODAY_QUERY_KEY];
  if (kind === "shift_move") return [rosterKey(projectId), TEAM_TODAY_QUERY_KEY];
  if (kind === "guests_in") return [checkInsKey(projectId)];
  if (kind === "arrival_mark") return [travelKey(projectId), roomingKey(projectId)];
  return [kind === "task_move" ? TASKS_QUERY_KEY : incidentsKey(projectId)];
}

/** Has what these changes show on read again, once each. */
export function readAgainAfter(queries: QueryClient, changes: readonly PhoneChange[]): void {
  const keys = changes.flatMap(({ kind, projectId }) => keysOf(kind, projectId));
  const once = new Map(keys.map((queryKey) => [JSON.stringify(queryKey), queryKey]));
  for (const queryKey of once.values()) void queries.invalidateQueries({ queryKey });
}
