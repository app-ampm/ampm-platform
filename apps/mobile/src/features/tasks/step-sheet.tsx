import { useRemoveTaskStep, useUpdateTaskStep } from "@ampm/api-client";
import { isIsoDate, type TaskStep, type TaskStepUpdateRequest } from "@ampm/core";
import { Button, DateInput, Input, Sheet, Stack } from "@ampm/ui";

import {
  changedEntries,
  hasErrors,
  textOrNull,
  withoutNul,
} from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { ChangeStep } from "@/features/weddings/change-step";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

const LABELS = { title: "Step", day: "Due" } as const;
const ORDER = ["title", "day"] as const;
export const STEP_TITLE_MAX = 255;

interface StepDraft {
  readonly title: string;
  readonly day: string;
}

const draftFromStep = (step: TaskStep | null): StepDraft => ({
  title: step?.title ?? "",
  day: step?.dueDate ?? "",
});

const fieldsOf = ({ title, day }: StepDraft): TaskStepUpdateRequest => ({
  title: withoutNul(title).trim(),
  dueDate: textOrNull(day),
});

const check = ({ title, day }: StepDraft) => ({
  title: textOrNull(withoutNul(title)) === null ? "Say what the step is" : undefined,
  day:
    day.trim() === "" || isIsoDate(day) ? undefined : "Enter a whole date, like 12 February 2027",
});

export interface StepSheetProps {
  readonly taskId: string;
  /** The step to change; null while the sheet is closed. */
  readonly step: TaskStep | null;
  readonly onClose: () => void;
}

function useStepForm({ taskId, step, onClose }: StepSheetProps) {
  const update = useUpdateTaskStep(taskId);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    step !== null,
    step,
    draftFromStep,
  );
  const { blocked, fieldRef } = useBlockedSave(LABELS, ORDER);
  const submit = (): void => {
    if (!step || update.isPending) return;
    const errors = check(draft);
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    const body = changedEntries(fieldsOf(draft), fieldsOf(draftFromStep(step)));
    if (Object.keys(body).length === 0) return onClose();
    change(update, { stepId: step.id, ...body }, () => ({
      title: "The step is saved",
      tone: "success",
    }));
  };
  const errors = showErrors ? check(draft) : { title: undefined, day: undefined };
  return { draft, patch, errors, fieldRef, isPending: update.isPending, submit };
}

type StepForm = ReturnType<typeof useStepForm>;

function StepFields({ draft, patch, errors, fieldRef }: StepForm) {
  return (
    <>
      <Input
        label={LABELS.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={STEP_TITLE_MAX}
        ref={fieldRef("title")}
        testID="step-title"
      />
      <DateInput
        label={LABELS.day}
        value={draft.day}
        onChange={(day) => patch({ day })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID="step-day"
      />
    </>
  );
}

function TakeOff({ taskId, stepId, onClose }: Omit<StepSheetProps, "step"> & { stepId: string }) {
  const remove = useRemoveTaskStep(taskId);
  const change = useSheetChange(onClose);
  return (
    <ChangeStep
      label="Take the step off"
      what="It goes for the whole team."
      isDestructive
      isLoading={remove.isPending}
      onPress={() => change(remove, stepId, () => ({ title: "The step is off", tone: "success" }))}
      testID="step-remove"
    />
  );
}

/**
 * Change what a step says and when it is due, or take it off.
 *
 *   <StepSheet taskId={task.id} step={editing} onClose={close} />
 */
export function StepSheet(props: StepSheetProps) {
  const { taskId, step, onClose } = props;
  const form = useStepForm(props);
  const shown = useLast(step);
  return (
    <Sheet
      open={step !== null}
      onClose={onClose}
      title="Change the step"
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="step-submit">
          Save
        </Button>
      }
      testID="step-sheet"
    >
      <Stack gap={4}>
        <StepFields {...form} />
        {shown ? <TakeOff taskId={taskId} stepId={shown.id} onClose={onClose} /> : null}
      </Stack>
    </Sheet>
  );
}
