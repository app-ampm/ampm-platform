import { dayInFull, indiaDay, type TaskOverview } from "@ampm/core";
import { Button, Row, ScreenHeader, SegmentedControl, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { TeamListHeader } from "@/components/team-list-header";
import { useWindowClass } from "@/navigation/use-window-class";

import { boardTitle, lateSentence } from "./tasks.format";
import { PhoneChips, WeddingChips, type TasksChipsProps } from "./tasks-chips";
import { isTasksView, TASKS_VIEWS, WHOSE, type TasksView } from "./tasks-view";

export interface TasksHeaderProps extends TasksChipsProps {
  /** The numbers of what is shown: one wedding's, or every one's. */
  readonly shown: TaskOverview | undefined;
  readonly view: TasksView;
  readonly onView: (view: TasksView) => void;
  /** What is searched now. */
  readonly words: string;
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

const subtitleOf = ({ shown, projectId }: TasksHeaderProps): string | undefined =>
  shown ? lateSentence(shown, projectId === null) : undefined;

/** At a desk: the day, how many are due, the search with whose they are and how they are laid out, and the weddings. */
function DeskHeader(props: TasksHeaderProps) {
  const { shown, who, projectId, onAsk, words, onSearch, onNew } = props;
  return (
    <Stack gap={5}>
      <ScreenHeader
        eyebrow={dayInFull(indiaDay(new Date()))}
        title={boardTitle(shown?.counts)}
        subtitle={subtitleOf(props)}
        actions={
          onNew ? (
            <Button icon="plus" onPress={onNew} testID="tasks-new">
              New task
            </Button>
          ) : undefined
        }
      />
      <Row gap={3} wrap>
        <SearchField
          label="Search tasks"
          initialWords={words}
          onSearch={onSearch}
          className="min-w-64 flex-1"
          testID="tasks-search"
        />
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
    </Stack>
  );
}

/** On a phone the search is behind a round button, so that the first tasks are in sight. */
function PhoneHeader(props: TasksHeaderProps) {
  const { words, onSearch, onNew } = props;
  return (
    <Stack gap={3.5}>
      <TeamListHeader
        title="Tasks"
        subtitle={subtitleOf(props)}
        search={{ label: "Search tasks", words, onSearch, isFolded: true, testID: "tasks-search" }}
        add={
          onNew ? { label: "New task", press: { onPress: onNew }, testID: "tasks-new" } : undefined
        }
      />
      <ViewSwitch {...props} fullWidth />
      <PhoneChips {...props} />
    </Stack>
  );
}

/**
 * The tasks' header (ATasks): how many are due this week and which are late, the way to a new one, a search, whose they
 * are, how they are laid out, and a chip for each wedding.
 *
 *   <TasksHeader shown={shown} who={who} projectId={projectId} onAsk={ask} … onNew={canCreate ? open : undefined} />
 */
export function TasksHeader(props: TasksHeaderProps) {
  const { isWide } = useWindowClass();
  return isWide ? <DeskHeader {...props} /> : <PhoneHeader {...props} />;
}
