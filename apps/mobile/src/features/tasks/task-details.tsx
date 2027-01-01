import type { ReactNode } from "react";

import { formatDay, type TaskDetail } from "@ampm/core";
import { Button } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { weddingFunctionHref, weddingHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { dueOnPage } from "./task-page.format";
import { PRIORITY_WORDS } from "./tasks.format";
import type { TaskRights } from "./use-task-permissions";

export interface TaskDetailsProps {
  readonly task: TaskDetail;
  readonly rights: Pick<TaskRights, "canEdit" | "canOpenWedding">;
  readonly onEdit: () => void;
}

interface OpenProps {
  readonly href: Parameters<ReturnType<typeof usePageLink>>[0];
  readonly what: string;
  readonly testID: string;
}

function Open({ href, what, testID }: OpenProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(href)}
      accessibilityLabel={`Open ${what}`}
      testID={testID}
    >
      Open
    </Button>
  );
}

/** Which wedding and which of its functions it is for, each with the way there for one who may open it. */
function placeFacts({ wedding, function: fn }: TaskDetail, canOpen: boolean): readonly FactRow[] {
  if (!wedding) return [{ key: "wedding", label: "Wedding", value: "None: it is AMPM’s own" }];
  const open = (props: OpenProps): ReactNode => (canOpen ? <Open {...props} /> : undefined);
  const place: FactRow = {
    key: "wedding",
    label: "Wedding",
    value: wedding.name,
    trailing: open({
      href: weddingHref(wedding.id),
      what: wedding.name,
      testID: "task-open-wedding",
    }),
  };
  if (!fn) return [place];
  const href = weddingFunctionHref(wedding.id, fn.id);
  return [
    place,
    {
      key: "function",
      label: "Function",
      value: fn.name,
      trailing: open({ href, what: fn.name, testID: "task-open-function" }),
    },
  ];
}

/**
 * What is known of a task (ATaskOne): who does it, by when, how pressing it is, what it is for and who gave
 * it out, with the way to change it.
 *
 *   <TaskDetails task={task} rights={rights} onEdit={open} />
 */
export function TaskDetails({ task, rights, onEdit }: TaskDetailsProps) {
  const facts: readonly FactRow[] = [
    { key: "who", label: "Who does it", value: task.owner.name },
    { key: "due", label: "Due", value: dueOnPage(task) ?? "No day yet" },
    { key: "priority", label: "How urgent", value: PRIORITY_WORDS[task.priority] },
    ...placeFacts(task, rights.canOpenWedding),
    {
      key: "from",
      label: "Given out by",
      value: task.createdBy?.name ?? "AMPM",
      detail: formatDay(task.createdAt),
    },
  ];
  return (
    <Panel
      title="Details"
      trailing={
        rights.canEdit ? (
          <Button
            variant="link"
            size="sm"
            onPress={onEdit}
            accessibilityLabel="Change the task"
            testID="task-edit"
          >
            Change
          </Button>
        ) : undefined
      }
      testID="task-details"
    >
      <FactRows items={facts} isNarrow />
    </Panel>
  );
}
