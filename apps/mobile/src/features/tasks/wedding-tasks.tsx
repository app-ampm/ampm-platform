import { useMe } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { hasStaffArea } from "@/navigation/staff-areas";
import { usePageLink } from "@/navigation/use-page-link";

import { NextTasks } from "./next-tasks";
import { tasksHref } from "./tasks.format";

const SHOWN = 4;

/**
 * What is next to do for one wedding, on its own page (Admin-Wedding), whoever does it, the soonest due first.
 * Nothing for someone whose role reads no tasks.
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
  if (!me || !hasStaffArea(me, "tasks")) return null;
  return (
    <NextTasks
      title="Next to do"
      asked={{ projectId: wedding.id, limit: SHOWN }}
      none="Nothing is left to do for this wedding."
      isOnItsWedding
      more={{ label: "All its tasks", ...link(tasksHref(wedding.id)) }}
      testID="wedding-tasks"
    />
  );
}
