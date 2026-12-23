import { useAddMilestone, useUpdateMilestone } from "@ampm/api-client";
import type { PaymentMilestone } from "@ampm/core";
import { Button, Callout, DateInput, Input, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkMilestone,
  draftFromMilestone,
  MILESTONE_FIELD_ORDER,
  MILESTONE_LABELS as LABELS,
  milestoneBody,
  milestoneChanges,
} from "./milestone-form";

const NAME_MAX = 255;

export interface MilestoneSheetProps {
  readonly projectId: string;
  /** The part to change, or "new" for one more; null while the sheet is closed. */
  readonly target: PaymentMilestone | "new" | null;
  readonly onClose: () => void;
}

/** The draft, its checks and the save: an edit that changed nothing closes the sheet. */
function useMilestoneForm({ projectId, target, onClose }: MilestoneSheetProps) {
  const isOpen = target !== null;
  const last = useLast(target);
  const milestone = last === "new" ? null : last;
  const add = useAddMilestone(projectId);
  const update = useUpdateMilestone(projectId, milestone?.id ?? "");
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(isOpen, milestone, draftFromMilestone);
  const { blocked, fieldRef } = useBlockedSave(LABELS, MILESTONE_FIELD_ORDER);
  const check = () => checkMilestone(sheet.draft, (milestone?.payments.length ?? 0) > 0);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = check();
    sheet.setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    const { name } = milestoneBody(sheet.draft);
    const said = { title: `${name} is saved`, tone: "success" } as const;
    if (!milestone) return change(add, milestoneBody(sheet.draft), () => said);
    const body = milestoneChanges(sheet.draft, milestone);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => said);
  };
  const { draft, patch, showErrors } = sheet;
  const errors = showErrors ? check() : null;
  // While its invoice is with the family, the invoice says how much and by when.
  const isAsked = Boolean(milestone?.invoice?.sentAt);
  return { milestone, draft, patch, errors, fieldRef, isPending, isAsked, submit };
}

type MilestoneForm = ReturnType<typeof useMilestoneForm>;

interface FieldsProps {
  readonly form: MilestoneForm;
}

function MilestoneFields({ form: { draft, patch, errors, fieldRef, isAsked } }: FieldsProps) {
  return (
    <>
      <Input
        label={LABELS.name}
        required
        placeholder="e.g. To hold your dates"
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        helpText="The family reads it"
        errorText={errors?.name}
        maxLength={NAME_MAX}
        ref={fieldRef("name")}
        testID="milestone-name"
      />
      <Input
        label={LABELS.amount}
        prefix="₹"
        placeholder="e.g. 1250000"
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText="In rupees, taxes included. Leave it empty for “the rest”."
        errorText={errors?.amount}
        disabled={isAsked}
        ref={fieldRef("amount")}
        testID="milestone-amount"
      />
      <DateInput
        label={LABELS.dueDate}
        value={draft.dueDate}
        onChange={(dueDate) => patch({ dueDate })}
        errorText={errors?.dueDate}
        disabled={isAsked}
        ref={fieldRef("dueDate")}
        testID="milestone-due"
      />
    </>
  );
}

/**
 * Add one of the parts a client pays in, or change it (TW-82, D-325). Once its invoice is with the family only
 * its name changes here: the invoice says the rest.
 *
 *   <MilestoneSheet projectId={wedding.id} target="new" onClose={close} />
 */
export function MilestoneSheet(props: MilestoneSheetProps) {
  const form = useMilestoneForm(props);
  const isNew = form.milestone === null;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? "Add a milestone" : "Change the milestone"}
      footer={
        <Button
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="milestone-sheet-save"
        >
          {isNew ? "Add it" : "Save"}
        </Button>
      }
      testID="milestone-sheet"
    >
      <Stack gap={4}>
        {form.isAsked ? (
          <Callout kind="info" title="The family has its invoice">
            That says how much it is and when it’s due. Cancel the invoice to change either.
          </Callout>
        ) : null}
        <MilestoneFields form={form} />
      </Stack>
    </Sheet>
  );
}
