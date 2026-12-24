import { useAddCostEntry, useCorrectCostEntry } from "@ampm/api-client";
import { indiaDay, type CostEntry } from "@ampm/core";
import { Button, DateInput, Input, InternalPanel, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkSpent,
  draftFromSpent,
  SPENT_FIELD_ORDER,
  SPENT_LABELS as LABELS,
  spentBody,
  spentChanges,
} from "./spent-form";

const DESCRIPTION_MAX = 1000;

export interface SpentSheetProps {
  readonly projectId: string;
  readonly lineId: string;
  /** The cost put right, or "new" to write one down; null while the sheet is closed. */
  readonly target: CostEntry | "new" | null;
  readonly onClose: () => void;
}

/** The draft, its checks and the save: a correction that changed nothing closes the sheet. */
function useSpentForm({ projectId, lineId, target, onClose }: SpentSheetProps) {
  const add = useAddCostEntry(projectId, lineId);
  const correct = useCorrectCostEntry(projectId, lineId);
  const change = useSheetChange(onClose);
  const isOpen = target !== null;
  const entry = target === "new" ? null : target;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, entry, draftFromSpent);
  const { blocked, fieldRef } = useBlockedSave(LABELS, SPENT_FIELD_ORDER);
  const isPending = add.isPending || correct.isPending;
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = checkSpent(draft, new Date());
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    if (entry) {
      const body = spentChanges(draft, entry);
      if (Object.keys(body).length === 0) return onClose();
      const said = { title: "The cost is put right", tone: "success" } as const;
      return change(correct, { id: entry.id, body }, () => said);
    }
    const body = spentBody(draft);
    if (body) change(add, body, () => ({ title: "The cost is written down", tone: "success" }));
  };
  const errors = showErrors ? checkSpent(draft, new Date()) : null;
  return { draft, patch, errors, fieldRef, isPending, submit };
}

type SpentForm = ReturnType<typeof useSpentForm>;

function SpentFields({ form: { draft, patch, errors, fieldRef } }: { readonly form: SpentForm }) {
  return (
    <InternalPanel>
      <Input
        label={LABELS.description}
        required
        placeholder="e.g. Advance to the florist"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        errorText={errors?.description}
        maxLength={DESCRIPTION_MAX}
        ref={fieldRef("description")}
        testID="spent-description"
      />
      <Input
        label={LABELS.amount}
        required
        prefix="₹"
        placeholder="e.g. 50000"
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText="In rupees, taxes included"
        errorText={errors?.amount}
        ref={fieldRef("amount")}
        testID="spent-amount"
      />
      <DateInput
        label={LABELS.day}
        required
        value={draft.day}
        onChange={(day) => patch({ day })}
        latest={indiaDay(new Date())}
        errorText={errors?.day}
        ref={fieldRef("day")}
        testID="spent-day"
      />
    </InternalPanel>
  );
}

/**
 * Write down what was spent on a line of the budget, or put one right (TW-37, D-324). None of it ever reaches
 * the family.
 *
 *   <SpentSheet projectId={wedding.id} lineId={line.id} target={target} onClose={close} />
 */
export function SpentSheet(props: SpentSheetProps) {
  const form = useSpentForm(props);
  const isNew = (useLast(props.target) ?? "new") === "new";
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? "Write down a cost" : "Put this cost right"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="spent-save">
          {isNew ? "Write it down" : "Save"}
        </Button>
      }
      testID="spent-sheet"
    >
      <Stack gap={4}>
        <SpentFields form={form} />
      </Stack>
    </Sheet>
  );
}
