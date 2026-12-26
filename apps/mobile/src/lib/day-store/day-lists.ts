import {
  keptList,
  type KeptChange,
  type PhoneStanding,
  type WaitingChanges,
} from "@ampm/api-client";
import {
  isKind,
  taskDetail,
  withTaskMoved,
  type KeptWedding,
  type PhoneChange,
  type TaskDetail,
} from "@ampm/core";

import type { StoredChange } from "./day-changes";
import type { DayKnown } from "./day-known";
import type { StoredPhoto } from "./day-photos";

/** What a list is put together from. */
export interface ListParts {
  /** The weddings that may be read now. */
  readonly kept: readonly KeptWedding[];
  /** The tasks kept, as AMPM answered them. */
  readonly tasks: readonly unknown[];
  readonly waiting: WaitingChanges;
  readonly now: Date;
}

const movedBy = (task: TaskDetail, changes: readonly PhoneChange[]): TaskDetail =>
  changes.reduce((now, each) => (isKind(each, "task_move") ? withTaskMoved(now, each) : now), task);

/**
 * A list put together from what is kept, with what waits to be sent on it: a task that was finished here isn't among the
 * open ones any more. Null where what is kept can't say.
 *
 * @example
 * listFrom("/tasks?who=mine&state=open", { kept, tasks: await answers.tasks(), waiting, now });
 */
export function listFrom(path: string, { kept, tasks, waiting, now }: ListParts): unknown {
  const { changes, by } = waiting;
  const ids = new Set(kept.map(({ wedding }) => wedding.id));
  const readable = tasks.flatMap((body) => taskDetail.safeParse(body).data ?? []);
  return keptList(path, {
    ...{ now, userId: by.id },
    weddings: kept.map(({ wedding }) => wedding),
    tasks: readable
      .filter(({ wedding }) => wedding !== null && ids.has(wedding.id))
      .map((task) => movedBy(task, changes)),
  });
}

/**
 * What is still to be said of the phone's own list and of its photos, with the name of the wedding each is of.
 *
 * @example
 * standingFrom(known, await changes.all(known.ownerId), []).waiting.length; // 3
 */
export function standingFrom(
  known: DayKnown,
  changes: readonly StoredChange[],
  photos: readonly StoredPhoto[],
): PhoneStanding {
  const weddingOf = (projectId: string | undefined): string | null =>
    known.weddings.find(({ wedding }) => wedding.id === projectId)?.wedding.name ?? null;
  const stored: readonly (KeptChange & Pick<StoredChange, "message">)[] = [
    ...changes.map((each) => ({ ...each, wedding: weddingOf(each.change?.projectId) })),
    ...photos.map(({ id, name, message, projectId, incidentId, takenAt }) => ({
      ...{ id, name, message, change: null, wedding: weddingOf(projectId) },
      photo: { incidentId, takenAt },
    })),
  ];
  const shown = ({ message: _, ...each }: (typeof stored)[number]): KeptChange => each;
  return {
    heardAt: new Date(known.heardAt).toISOString(),
    signInEndsAt: known.signInEndsAt,
    waiting: stored.filter(({ message }) => message === null).map(shown),
    notTaken: stored.flatMap((each) =>
      each.message === null ? [] : [{ ...shown(each), message: each.message }],
    ),
  };
}
