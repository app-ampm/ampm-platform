import { useEffect, useState } from "react";

import { useAddTaskLink, useTasks } from "@ampm/api-client";
import { isAppError, type TaskDetail } from "@ampm/core";
import { Button, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { linkedLine } from "./task-page.format";

export interface LinkSheetProps {
  readonly task: TaskDetail;
  readonly open: boolean;
  readonly onClose: () => void;
}

const MOST = 100;

/** The wedding's other open tasks that this one does not wait for yet. */
function useChoices({ id, wedding, links }: TaskDetail, open: boolean) {
  const tasks = useTasks(
    { projectId: wedding?.id, limit: MOST },
    { enabled: open && wedding !== null },
  );
  const taken = new Set([id, ...(links?.waitsFor ?? []).map((other) => other.id)]);
  const options = tasks.items
    .filter((other) => !taken.has(other.id))
    .map((other) => ({
      value: other.id,
      label: other.title,
      description: linkedLine(other),
    }));
  return { options, isEmpty: !tasks.isPending && options.length === 0 };
}

/** The task chosen, what is wrong with it, and the save; a refusal is said under the choice. */
function useLinkForm({ task, open, onClose }: LinkSheetProps) {
  const [otherId, setOtherId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const add = useAddTaskLink(task.id);
  const change = useSheetChange(onClose);
  const choose = (id: string | null): void => {
    setOtherId(id);
    setError(undefined);
  };
  useEffect(() => {
    if (open) choose(null);
  }, [open]);
  const isShown = (failure: Error): boolean => {
    const why = isAppError(failure) ? failure.details?.[0]?.message : undefined;
    setError(why);
    return why !== undefined;
  };
  const submit = (): void => {
    if (add.isPending) return;
    if (otherId === null) return setError("Choose the task to wait for");
    change(add, otherId, () => ({ title: "It waits for that now", tone: "success" }), isShown);
  };
  return { otherId, choose, error, isPending: add.isPending, submit };
}

/**
 * Makes a task wait for another of its wedding's: until that one is done, this one can't start.
 *
 *   <LinkSheet task={task} open={isAdding} onClose={close} />
 */
export function LinkSheet(props: LinkSheetProps) {
  const { task, open, onClose } = props;
  const { otherId, choose, error, isPending, submit } = useLinkForm(props);
  const { options, isEmpty } = useChoices(task, open);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="What must be done first?"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="link-submit">
          Make it wait
        </Button>
      }
      testID="link-sheet"
    >
      <Stack gap={4}>
        <Text>
          Until that task is done, this one can’t be started or finished. Whoever does this one is
          told when it can.
        </Text>
        <Select
          label="Task"
          required
          value={otherId}
          options={options}
          onChange={choose}
          placeholder="Choose one"
          helpText={isEmpty ? "This wedding has no other open task" : undefined}
          searchable
          searchLabel="Find a task"
          errorText={error}
          testID="link-task"
        />
      </Stack>
    </Sheet>
  );
}
