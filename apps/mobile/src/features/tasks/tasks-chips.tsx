import { useTaskOverview } from "@ampm/api-client";
import type { TaskOverview } from "@ampm/core";
import { FilterChip, ScrollRow } from "@ampm/ui";

import type { TasksAsked } from "./tasks-view";

/** Whose tasks, and on which wedding. */
export type TasksOf = Pick<TasksAsked, "who" | "projectId">;

export interface TasksChipsProps extends TasksOf {
  readonly onAsk: (asked: TasksOf) => void;
}

const openIn = ({ counts }: TaskOverview): number =>
  counts.late + counts.today + counts.week + counts.later + counts.undated;

interface EachWeddingProps extends Pick<TasksChipsProps, "projectId"> {
  readonly overview: TaskOverview | undefined;
  readonly onWedding: (projectId: string) => void;
}

/** The weddings with something open, the busiest first; the one shown keeps its chip once it has none. */
function EachWedding({ overview, projectId, onWedding }: EachWeddingProps) {
  const weddings = overview?.weddings ?? [];
  const isMissing =
    overview !== undefined && projectId !== null && !weddings.some(({ id }) => id === projectId);
  return (
    <>
      {isMissing ? <FilterChip label="This wedding" count={0} selected /> : null}
      {weddings.map(({ id, name, open }) => (
        <FilterChip
          key={id}
          label={name}
          count={open}
          selected={id === projectId}
          onPress={() => onWedding(id)}
          testID={`tasks-wedding-${id}`}
        />
      ))}
    </>
  );
}

/**
 * Which wedding, at a desk, where whose they are is chosen beside it. Nothing while no wedding has a task.
 *
 *   <WeddingChips who={who} projectId={projectId} onAsk={ask} />
 */
export function WeddingChips({ who, projectId, onAsk }: TasksChipsProps) {
  const overview = useTaskOverview({ who }).data;
  if (projectId === null && (overview?.weddings ?? []).length === 0) return null;
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which wedding"
      testID="tasks-weddings"
    >
      <FilterChip
        label="All weddings"
        count={overview && openIn(overview)}
        selected={projectId === null}
        onPress={() => onAsk({ who, projectId: null })}
        testID="tasks-wedding-all"
      />
      <EachWedding
        overview={overview}
        projectId={projectId}
        onWedding={(id) => onAsk({ who, projectId: id })}
      />
    </ScrollRow>
  );
}

/**
 * Whose tasks and which wedding's in one row, on a phone, where two rows of switches would push the tasks off
 * the screen: the reader's own, everyone's, or everyone's on one wedding.
 *
 *   <PhoneChips who={who} projectId={projectId} onAsk={ask} />
 */
export function PhoneChips({ who, projectId, onAsk }: TasksChipsProps) {
  const mine = useTaskOverview({ who: "mine" }).data;
  const everyone = useTaskOverview({ who: "everyone" }).data;
  const isOfAll = projectId === null;
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Whose tasks"
      testID="tasks-weddings"
    >
      <FilterChip
        label="Mine"
        count={mine && openIn(mine)}
        selected={isOfAll && who === "mine"}
        onPress={() => onAsk({ who: "mine", projectId: null })}
        testID="tasks-mine"
      />
      <FilterChip
        label="Everyone’s"
        count={everyone && openIn(everyone)}
        selected={isOfAll && who === "everyone"}
        onPress={() => onAsk({ who: "everyone", projectId: null })}
        testID="tasks-everyone"
      />
      <EachWedding
        overview={everyone}
        projectId={projectId}
        onWedding={(id) => onAsk({ who: "everyone", projectId: id })}
      />
    </ScrollRow>
  );
}
