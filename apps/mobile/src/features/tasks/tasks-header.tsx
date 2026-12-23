import type { TaskOverview } from "@ampm/core";
import { Button, Row, ScreenHeader, SegmentedControl, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { useWindowClass } from "@/navigation/use-window-class";

import { boardTitle, lateSentence } from "./tasks.format";
import { PhoneChips, WeddingChips, type TasksChipsProps } from "./tasks-chips";
import { isTasksView, TASKS_VIEWS, WHOSE, type TasksView } from "./tasks-view";

export interface TasksHeaderProps extends TasksChipsProps {
  /** The numbers of what is shown: one wedding's, or every one's. */
  readonly shown: TaskOverview | undefined;
  readonly view: TasksView;
  readonly onView: (view: TasksView) => void;
  readonly onSearch: (words: string) => void;
  /** Opens the form; left out for someone who may not give one out. */
  readonly onNew: (() => void) | undefined;
}

interface ViewSwitchProps extends Pick<TasksHeaderProps, "view" | "onView"> {
  readonly fullWidth?: boolean;
}

function ViewSwitch({ view, onView, fullWidth = false }: ViewSwitchProps) {
  return (
    <SegmentedControl
      accessibilityLabel="How to show them"
      options={TASKS_VIEWS}
      value={view}
      onChange={(value) => (isTasksView(value) ? onView(value) : undefined)}
      fullWidth={fullWidth}
      testID="tasks-view"
    />
  );
}

/** At a desk: whose they are, how they are laid out, and under them the weddings. */
function DeskSwitches(props: TasksHeaderProps) {
  const { who, projectId, onAsk } = props;
  return (
    <>
      <Row gap={3} wrap>
        <SegmentedControl
          accessibilityLabel="Whose tasks"
          options={WHOSE}
          value={who}
          onChange={(value) => onAsk({ who: value === "mine" ? "mine" : "everyone", projectId })}
          testID="tasks-who"
        />
        <ViewSwitch {...props} />
      </Row>
      <WeddingChips {...props} />
    </>
  );
}

interface TopProps extends Pick<TasksHeaderProps, "shown" | "projectId" | "onSearch" | "onNew"> {
  readonly isWide: boolean;
}

/** The title, how many are late, the search and the way to a new one. */
function Top({ shown, projectId, onSearch, onNew, isWide }: TopProps) {
  const search = (className: string) => (
    <SearchField
      label="Search tasks"
      onSearch={onSearch}
      className={className}
      testID="tasks-search"
    />
  );
  const add = onNew ? (
    <Button
      size={isWide ? "md" : "sm"}
      icon="plus"
      onPress={onNew}
      accessibilityLabel="New task"
      testID="tasks-new"
    >
      {isWide ? "New task" : undefined}
    </Button>
  ) : null;
  const subtitle = shown ? lateSentence(shown, projectId === null) : undefined;
  if (!isWide) {
    return (
      <>
        <ScreenHeader title="Tasks" subtitle={subtitle} trailing={add} />
        {search("w-full")}
      </>
    );
  }
  const actions = (
    <Row gap={3}>
      {search("w-56 xl:w-80")}
      {add}
    </Row>
  );
  return <ScreenHeader title={boardTitle(shown?.counts)} subtitle={subtitle} actions={actions} />;
}

/**
 * The tasks' header (Admin-Tasks): how many are due this week and which are late, a search, the way to a new
 * one, whose they are, how they are laid out, and a chip for each wedding.
 *
 *   <TasksHeader shown={shown} who={who} projectId={projectId} onAsk={ask} … onNew={canCreate ? open : undefined} />
 */
export function TasksHeader(props: TasksHeaderProps) {
  const { isWide } = useWindowClass();
  return (
    <Stack gap={isWide ? 4.5 : 3.5}>
      <Top {...props} isWide={isWide} />
      {isWide ? (
        <DeskSwitches {...props} />
      ) : (
        <>
          <ViewSwitch {...props} fullWidth />
          <PhoneChips {...props} />
        </>
      )}
    </Stack>
  );
}
