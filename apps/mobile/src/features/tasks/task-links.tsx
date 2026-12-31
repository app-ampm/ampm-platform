import { useState } from "react";

import { useRemoveTaskLink } from "@ampm/api-client";
import type { LinkedTask, TaskDetail } from "@ampm/core";
import { Button, ListItem, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { usePageLink } from "@/navigation/use-page-link";

import { LinkSheet } from "./link-sheet";
import { linkedLine } from "./task-page.format";
import { taskHref, taskStatusLook } from "./tasks.format";
import type { TaskRights } from "./use-task-permissions";

interface LinkRowProps {
  readonly other: LinkedTask;
  /** Stops this task waiting for it; left out where that is not for this reader. */
  readonly onRemove?: (() => void) | undefined;
}

function LinkRow({ other, onRemove }: LinkRowProps) {
  const link = usePageLink();
  const { id, title, status } = other;
  return (
    <Row gap={1} className="border-t border-subtle">
      <ListItem
        tone="plain"
        title={title}
        titleLines={3}
        subtitle={linkedLine(other)}
        // Under the words: the panel at the side is narrow.
        footer={<StatusMark {...taskStatusLook(status)} />}
        showChevron={onRemove === undefined}
        className="min-w-0 flex-1 border-t-0"
        testID={`link-${id}`}
        {...link(taskHref(id))}
      />
      {onRemove ? (
        <Button
          variant="ghost"
          size="sm"
          icon="x"
          onPress={onRemove}
          accessibilityLabel={`Stop waiting for ${title}`}
          className="self-center"
          testID={`link-${id}-remove`}
        />
      ) : null}
    </Row>
  );
}

interface LinkListProps {
  readonly title: string;
  readonly tasks: readonly LinkedTask[];
  readonly onRemove?: ((otherId: string) => void) | undefined;
}

function LinkList({ title, tasks, onRemove }: LinkListProps) {
  if (tasks.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text weight="semibold" className="text-sm">
        {title}
      </Text>
      <RowList>
        {tasks.map((other) => (
          <LinkRow
            key={other.id}
            other={other}
            onRemove={onRemove ? () => onRemove(other.id) : undefined}
          />
        ))}
      </RowList>
    </Stack>
  );
}

function AddLink({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel="Make it wait for another task"
      testID="link-add"
    >
      Add
    </Button>
  );
}

export interface TaskLinksProps {
  readonly task: TaskDetail;
  readonly rights: Pick<TaskRights, "canAddLink" | "canRemoveLink">;
}

/**
 * What a task waits for and what waits for it (TW-71), each opening its own page. Nothing where it has neither
 * and this reader can't add one, or for one who may not see them.
 *
 *   <TaskLinks task={task} rights={rights} />
 */
export function TaskLinks({ task, rights: { canAddLink, canRemoveLink } }: TaskLinksProps) {
  const [isAdding, setIsAdding] = useState(false);
  const remove = useRemoveTaskLink(task.id);
  const change = useSheetChange(() => undefined);
  const { links } = task;
  if (!links) return null;
  const hasNone = links.waitsFor.length + links.holdsUp.length === 0;
  if (hasNone && !canAddLink) return null;
  const stopWaiting = (otherId: string): void =>
    change(remove, otherId, () => ({ title: "It no longer waits for that", tone: "success" }));
  return (
    <>
      <Panel
        title="What comes first"
        trailing={canAddLink ? <AddLink onPress={() => setIsAdding(true)} /> : undefined}
        testID="task-links"
      >
        {hasNone ? <Text tone="muted">It waits for no other task.</Text> : null}
        <LinkList
          title="It waits for"
          tasks={links.waitsFor}
          onRemove={canRemoveLink ? stopWaiting : undefined}
        />
        <LinkList title="Waits for this one" tasks={links.holdsUp} />
      </Panel>
      <LinkSheet task={task} open={isAdding} onClose={() => setIsAdding(false)} />
    </>
  );
}
