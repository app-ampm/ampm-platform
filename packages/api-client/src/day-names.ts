import {
  isKind,
  taskDetail,
  weddingCheckIns,
  weddingIncidents,
  weddingReadiness,
  weddingRoster,
  weddingRunOfShow,
  weddingTravel,
  type PhoneChange,
} from "@ampm/core";

import { keptPath } from "./kept-paths";
import { taskPath } from "./hooks/use-tasks";

/** Where a change shows, and what it is of can be read. */
export function readAt(change: PhoneChange): string {
  const { kind, projectId } = change;
  if (kind === "task_move") return taskPath(change.recordId);
  if (kind === "check_mark") return keptPath(projectId, "/readiness");
  if (kind === "cue_move" || kind === "cues_shift") return keptPath(projectId, "/run-of-show");
  if (kind === "shift_move") return keptPath(projectId, "/roster");
  if (kind === "guests_in") return keptPath(projectId, "/check-ins");
  return keptPath(projectId, kind === "arrival_mark" ? "/travel" : "/incidents");
}

const titleOf = (
  all: readonly { readonly id: string; readonly title: string }[] | undefined,
  id: string,
): string | null => all?.find((each) => each.id === id)?.title ?? null;

/**
 * What a change is of, by the name its page has for it: the check, the moment, whoever is on the shift, the incident, the
 * task, the household or the function.
 * Null where the answer it is looked up in doesn't say.
 *
 * @example
 * nameIn(change, readiness); // "Fire permit"
 */
export function nameIn(change: PhoneChange, data: unknown): string | null {
  if (isKind(change, "incident_report")) return change.body.title;
  const id = change.recordId;
  if (change.kind === "task_move") return taskDetail.safeParse(data).data?.title ?? null;
  if (change.kind === "check_mark") {
    const functions = weddingReadiness.safeParse(data).data?.functions;
    return titleOf(
      functions?.flatMap(({ checks }) => checks ?? []),
      id,
    );
  }
  if (change.kind === "cue_move" || change.kind === "cues_shift") {
    const functions = weddingRunOfShow.safeParse(data).data?.functions;
    return titleOf(
      functions?.flatMap(({ cues }) => cues ?? []),
      id,
    );
  }
  if (change.kind === "shift_move") {
    const shifts = weddingRoster.safeParse(data).data?.shifts;
    return shifts?.find((shift) => shift.id === id)?.person.name ?? null;
  }
  if (change.kind === "guests_in") {
    const functions = weddingCheckIns.safeParse(data).data?.functions;
    return functions?.find((each) => each.function.id === id)?.function.name ?? null;
  }
  if (change.kind === "arrival_mark") {
    const journeys = weddingTravel.safeParse(data).data?.journeys;
    return journeys?.find((journey) => journey.id === id)?.household.name ?? null;
  }
  return titleOf(weddingIncidents.safeParse(data).data?.incidents, id);
}
