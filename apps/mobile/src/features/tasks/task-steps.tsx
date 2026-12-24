import { useEffect, useRef, useState } from "react";

import { useAddTaskStep, useUpdateTaskStep } from "@ampm/api-client";
import { shortDayOfWeek, TASK_STEPS_MAX, type TaskDetail, type TaskStep } from "@ampm/core";
import { Button, Checkbox, cn, Input, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import { STEP_TITLE_MAX, StepSheet } from "./step-sheet";
import { stepsDone } from "./task-page.format";

export interface TaskStepsProps {
  readonly task: TaskDetail;
  readonly canEdit: boolean;
}

interface StepRowProps {
  readonly step: TaskStep;
  readonly isFirst: boolean;
  readonly canEdit: boolean;
  readonly onTick: (isDone: boolean) => void;
  readonly onChange: () => void;
}

function StepRow({ step, isFirst, canEdit, onTick, onChange }: StepRowProps) {
  const { id, title, dueDate, isDone } = step;
  return (
    <Row
      gap={3}
      className={cn("py-0.5", isFirst ? "" : "border-t border-subtle")}
      testID={`step-${id}`}
    >
      <Checkbox
        label={title}
        strikesWhenTicked
        checked={isDone}
        disabled={!canEdit}
        onCheckedChange={onTick}
        className="min-w-0 flex-1"
        testID={`step-${id}-tick`}
      />
      {dueDate && !isDone ? (
        <Text weight="semibold" tone="muted" className="shrink-0 text-md tabular-nums">
          {shortDayOfWeek(dueDate)}
        </Text>
      ) : null}
      {canEdit ? (
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          onPress={onChange}
          accessibilityLabel={`Change ${title}`}
          testID={`step-${id}-change`}
        />
      ) : null}
    </Row>
  );
}

/**
 * The next step as it is typed. The field empties the moment one is sent, so that whatever is typed after it is
 * never wiped, and holds it again when it didn't get there and nothing else was typed.
 */
function useNextStep(taskId: string) {
  const [title, setTitle] = useKeptText(`task-step-${taskId}`);
  const typed = useRef(title);
  useEffect(() => {
    typed.current = title;
  }, [title]);
  const add = useAddTaskStep(taskId);
  const change = useSheetChange(() => undefined);
  const submit = (words: string): void => {
    const step = words.trim();
    if (step === "" || add.isPending) return;
    setTitle("");
    const putBack = (): boolean => {
      if (typed.current === "") setTitle(step);
      return false;
    };
    change(add, { title: step }, () => null, putBack);
  };
  return { title, setTitle, isPending: add.isPending, submit };
}

/** One line to write the next step on; it stays open for the one after. */
function AddStep({ taskId }: { readonly taskId: string }) {
  const { title, setTitle, isPending, submit } = useNextStep(taskId);
  return (
    <Row gap={2.5} align="end">
      <Input
        label="Add a step"
        placeholder="e.g. Ask the hotel for the hall plan"
        value={title}
        onChangeText={setTitle}
        // The field's own words: on a phone, Return can come before the last letter is in `title`.
        onSubmitEditing={({ nativeEvent }) => submit(nativeEvent.text)}
        submitBehavior="submit"
        maxLength={STEP_TITLE_MAX}
        className="min-w-0 flex-1"
        testID="step-new"
      />
      <Button
        variant="ink"
        icon="plus"
        disabled={title.trim() === ""}
        loading={isPending}
        onPress={() => submit(title)}
        accessibilityLabel="Add the step"
        className="self-end"
        testID="step-add"
      />
    </Row>
  );
}

/** The steps as they stand, with the one being ticked shown as it will be. */
function useSteps({ id, steps }: TaskDetail) {
  const update = useUpdateTaskStep(id);
  const change = useSheetChange(() => undefined);
  const given = update.isPending ? update.variables : undefined;
  const shown = steps.map((step) =>
    given?.stepId === step.id && given.isDone !== undefined
      ? { ...step, isDone: given.isDone }
      : step,
  );
  const tick = (stepId: string, isDone: boolean): void =>
    change(update, { stepId, isDone }, () => null);
  return { shown, tick };
}

/**
 * The steps of a task (Admin-Task): each ticked in place, with the day it is due while it is not, and the next
 * one written underneath. Nothing for a reader who can't add one to a task that has none.
 *
 *   <TaskSteps task={task} canEdit={rights.canEdit} />
 */
export function TaskSteps({ task, canEdit }: TaskStepsProps) {
  const { shown, tick } = useSteps(task);
  const [editing, setEditing] = useState<TaskStep | null>(null);
  if (shown.length === 0 && !canEdit) return null;
  const done = stepsDone(shown);
  return (
    <>
      <Panel
        title="Steps"
        trailing={
          done ? (
            <Text weight="semibold" tone="muted" className="tabular-nums">
              {done}
            </Text>
          ) : undefined
        }
        testID="task-steps"
      >
        {shown.length > 0 ? (
          <Stack gap={0}>
            {shown.map((step, index) => (
              <StepRow
                key={step.id}
                step={step}
                isFirst={index === 0}
                canEdit={canEdit}
                onTick={(isDone) => tick(step.id, isDone)}
                onChange={() => setEditing(step)}
              />
            ))}
          </Stack>
        ) : null}
        {canEdit && shown.length < TASK_STEPS_MAX ? <AddStep taskId={task.id} /> : null}
      </Panel>
      <StepSheet taskId={task.id} step={editing} onClose={() => setEditing(null)} />
    </>
  );
}
