import { Button, Sheet, Stack } from "@ampm/ui";

import { AboutField, WhatFields, WhenFields, WhoField } from "./task-fields";
import { useTaskForm, type TaskFormTarget } from "./use-task-form";

/**
 * Give a task out, or change one (TW-70, TW-71): only what it is, its wedding and who does it must be given.
 * Where it stands is changed on its own page, not here.
 *
 *   <TaskSheet task={null} projectId={projectId} open={isAdding} onClose={close} />
 */
export function TaskSheet({ task, projectId, open, onClose }: TaskFormTarget) {
  const form = useTaskForm({ task, projectId, open, onClose });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? "Change the task" : "New task"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="task-submit">
          {task ? "Save" : "Give it out"}
        </Button>
      }
      testID="task-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} task={task} />
        <WhoField form={form} task={task} />
        <WhenFields form={form} />
        <AboutField form={form} />
      </Stack>
    </Sheet>
  );
}
