import { keptList, type WaitingChanges } from "@ampm/api-client";
import {
  isKind,
  taskDetail,
  withTaskMoved,
  type KeptWedding,
  type PhoneChange,
  type TaskDetail,
} from "@ampm/core";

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
