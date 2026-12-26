import { useMe, useTasks } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { hasStaffArea } from "@/navigation/staff-areas";
import { usePageLink } from "@/navigation/use-page-link";

import { NextTasks } from "./next-tasks";
import { tasksHref } from "./tasks.format";
import { useTaskPermissions } from "./use-task-permissions";

const SHOWN = 4;

/**
 * What is next to do for one wedding, on its own page (Admin-Wedding), whoever does it, the soonest due first.
 * Nothing for someone whose role reads no tasks; someone who reads only their own is told of those alone.
 *
 *   <WeddingTasks wedding={wedding} />
 */
export function WeddingTasks({
  wedding,
}: {
  readonly wedding: Pick<WeddingProjectStaffView, "id">;
}) {
  const link = usePageLink();
  const me = useMe().data;
  const { readsAllOf } = useTaskPermissions();
  const isThere = me !== undefined && hasStaffArea(me, "tasks");
  const everyones = { projectId: wedding.id, limit: SHOWN };
  const isMissing = useTasks(everyones, { enabled: isThere }).isError;
  // A phone keeps its owner's own tasks alone.
  const isOwnOnly = useIsCutOff() && isMissing;
  if (!isThere) return null;
  const readsAll = readsAllOf(wedding.id) && !isOwnOnly;
  return (
    <NextTasks
      title={isOwnOnly ? "Yours to do" : "Next to do"}
      asked={isOwnOnly ? { ...everyones, who: "mine" } : everyones}
      none={
        readsAll ? "No task is open on this wedding." : "No open task on this wedding is yours."
      }
      isOnItsWedding
      more={{
        label: readsAll ? "All its tasks" : "Your tasks on it",
        ...link(tasksHref(wedding.id)),
      }}
      testID="wedding-tasks"
    />
  );
}
