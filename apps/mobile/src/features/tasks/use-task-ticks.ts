import { useState } from "react";

import { useMoveTask } from "@ampm/api-client";
import { isAppError, type TaskSummary } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { isWaiting, WAITS_FOR_SIGNAL } from "@/features/weddings/use-sheet-change";

import { VERB_STATUS } from "./task-moves";
import { useTaskPermissions } from "./use-task-permissions";

/** Long enough to read which task it was and to reach Undo, short enough not to pile up on a busy morning. */
const UNDO_MS = 10_000;

/** One task's tick, as this person has it. */
export interface TaskTickState {
  readonly isTicked: boolean;
  /** Ticks it, or opens one that is done again; left out when that is not theirs to do. */
  readonly onTick: (() => void) | undefined;
  /** Why they can't, for a screen reader; undefined when they can. */
  readonly why: string | undefined;
}

type Ticked = Pick<
  TaskSummary,
  "id" | "title" | "status" | "owner" | "createdById" | "wedding" | "waitingFor" | "closedAt"
>;

/** Why a task's tick is not this person's to press. */
function whyNot({ owner, waitingFor, status }: Ticked): string {
  if (status === "cancelled") return "It was cancelled";
  if (waitingFor > 0) return "It waits for another task";
  return `${owner.name} does it`;
}

/** The tasks whose tick is on its way, which can't be pressed until it is answered. */
function useIds() {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const add = (id: string): void => setIds((held) => new Set(held).add(id));
  const drop = (id: string): void =>
    setIds((held) => new Set([...held].filter((each) => each !== id)));
  return { ids, add, drop };
}

/** Finishes a task, said with a way to take it back, and opens one again. */
function useFinish() {
  const toast = useToast();
  // Awaited one by one: several can be on their way at once, and each says how it went.
  const { mutateAsync } = useMoveTask();
  const sent = useIds();
  const failed = (error: unknown): void =>
    void toast.show({
      title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
      tone: "danger",
    });
  const reopen = async ({ id, title }: Ticked): Promise<void> => {
    sent.add(id);
    try {
      const answer = await mutateAsync({ taskId: id, status: VERB_STATUS.reopen });
      toast.show(
        isWaiting(answer) ? WAITS_FOR_SIGNAL : { title: `Open again: ${title}`, tone: "info" },
      );
    } catch (error) {
      failed(error);
    } finally {
      sent.drop(id);
    }
  };
  const finish = async (task: Ticked): Promise<void> => {
    sent.add(task.id);
    try {
      const answer = await mutateAsync({ taskId: task.id, status: VERB_STATUS.finish });
      const action = { label: "Undo", onPress: () => void reopen(task) };
      const said = isWaiting(answer)
        ? WAITS_FOR_SIGNAL
        : ({ title: `Done: ${task.title}`, tone: "success" } as const);
      toast.show({ ...said, durationMs: UNDO_MS, action });
    } catch (error) {
      failed(error);
    } finally {
      sent.drop(task.id);
    }
  };
  return { finish, reopen, isOnItsWay: (id: string): boolean => sent.ids.has(id) };
}

/**
 * The ticks of a list of tasks: one shows as done at once (`useMoveTask`), and is said with a way to take it back,
 * since a list is easy to tick on the wrong line.
 *
 *   const tickOf = useTaskTicks();
 *   <TaskLine task={task} tick={tickOf(task)} … />
 */
export function useTaskTicks(): (task: Ticked) => TaskTickState {
  const { rightsOn } = useTaskPermissions();
  const { finish, reopen, isOnItsWay } = useFinish();
  return (task) => {
    const isDone = task.status === "completed";
    if (isOnItsWay(task.id)) return { isTicked: isDone, onTick: undefined, why: undefined };
    const isTheirs = rightsOn(task).moves.includes(isDone ? "reopen" : "finish");
    const press = isDone ? reopen : finish;
    return {
      isTicked: isDone,
      onTick: isTheirs ? () => void press(task) : undefined,
      why: isTheirs ? undefined : whyNot(task),
    };
  };
}
