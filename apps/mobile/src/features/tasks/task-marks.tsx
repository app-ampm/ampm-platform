import type { ReactNode } from "react";

import type { TaskSummary } from "@ampm/core";
import { Row } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { taskMarkers } from "./tasks.format";

export interface TaskMarksProps {
  readonly task: TaskSummary;
  /** Under a heading that already says how far along it is. */
  readonly isInColumn?: boolean | undefined;
  /** Before them on their line: who does it, where the end of the row has no room for a name. */
  readonly children?: ReactNode;
}

/**
 * What somebody should know of a task before opening it, under its words: "Nobody is on it", "Stuck", "Urgent". Nothing
 * for a plain one.
 *
 *   <TaskMarks task={task} />
 */
export function TaskMarks({ task, isInColumn = false, children }: TaskMarksProps) {
  const marks = taskMarkers(task).filter(({ key }) => !isInColumn || key !== "status");
  if (marks.length === 0 && !children) return null;
  return (
    <Row gap={3.5} wrap className="gap-y-0.5">
      {children}
      {marks.map(({ key, label, tone }) => (
        <StatusMark key={key} label={label} tone={tone} />
      ))}
    </Row>
  );
}
