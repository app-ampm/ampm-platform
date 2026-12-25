import { useTaskOverview } from "@ampm/api-client";
import { capitalised, countWord } from "@ampm/core";
import { cn } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { NextTasks } from "./next-tasks";
import { dueNow, MY_TASKS_HREF } from "./tasks.format";

const SHOWN = 5;

/**
 * How many tasks are the reader's to do now, for the line under the greeting: "Four things are yours today."
 * Nothing while that is unknown, or none.
 */
export function useYoursToday(enabled: boolean): string | undefined {
  const { data } = useTaskOverview({ who: "mine" }, { enabled });
  const due = data ? dueNow(data.counts) : 0;
  if (due === 0) return undefined;
  return due === 1
    ? "One thing is yours today."
    : `${capitalised(countWord(due))} things are yours today.`;
}

/**
 * "Yours today" on the team's home (Admin-Home): what the reader has to do that is late or due today, each
 * ticked in place.
 *
 *   <YoursToday />
 */
export function YoursToday({ className }: { readonly className?: string | undefined }) {
  const link = usePageLink();
  return (
    <NextTasks
      title="Yours today"
      asked={{ who: "mine", when: "due", limit: SHOWN }}
      none="Nothing of yours is late or due today."
      more={{ label: "All your tasks", ...link(MY_TASKS_HREF) }}
      className={cn("gap-1", className)}
      testID="dashboard-tasks"
    />
  );
}
