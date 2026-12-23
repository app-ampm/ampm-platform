import { useCorrectApprovedAmount } from "@ampm/api-client";
import { moneyFromRupees, rupeesFromMinor, type BudgetLineInternalView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { rupeesFault } from "./budget-line-form";
import { priceText } from "./budget.format";

const REASON_MAX = 1000;
const LABELS = { approved: "The right amount", reason: "Why it changes" } as const;
type Field = keyof typeof LABELS;
const ORDER: readonly Field[] = ["approved", "reason"];

interface CorrectionDraft {
  readonly approved: string;
  readonly reason: string;
}

const draftOf = (line: BudgetLineInternalView): CorrectionDraft => ({
  approved: line.approved ? rupeesFromMinor(line.approved.minor) : "",
  reason: "",
});

const check = ({ approved, reason }: CorrectionDraft): Record<Field, string | undefined> => ({
  approved: rupeesFault(approved, "right amount", true),
  reason: textOrNull(withoutNul(reason)) === null ? "Say why it changes" : undefined,
});

export interface CorrectAmountSheetProps {
  readonly projectId: string;
  readonly line: BudgetLineInternalView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The draft, its checks and the save: the same amount again closes the sheet. */
function useCorrection({ projectId, line, open, onClose }: CorrectAmountSheetProps) {
  const correct = useCorrectApprovedAmount(projectId, line.id);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(open, line, draftOf);
  const { blocked, fieldRef } = useBlockedSave(LABELS, ORDER);
  const submit = (): void => {
    if (correct.isPending) return;
    const errors = check(draft);
    setShowErrors(hasErrors(errors));
    const approved = moneyFromRupees(draft.approved);
    if (blocked(errors) || !approved) return;
    if (approved.minor === line.approved?.minor) return onClose();
    const said = { title: `Approved is now ${priceText(approved)}`, tone: "success" } as const;
    change(correct, { approved, reason: withoutNul(draft.reason).trim() }, () => said);
  };
  const errors: Partial<Record<Field, string | undefined>> = showErrors ? check(draft) : {};
  return { draft, patch, errors, fieldRef, submit, isPending: correct.isPending };
}

function CorrectionFields({ form }: { readonly form: ReturnType<typeof useCorrection> }) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.approved}
        required
        prefix="₹"
        value={draft.approved}
        onChangeText={(approved) => patch({ approved })}
        keyboardType="decimal-pad"
        helpText="In rupees"
        errorText={errors.approved}
        ref={fieldRef("approved")}
        testID="budget-correct-amount"
      />
      <Input
        label={LABELS.reason}
        required
        value={draft.reason}
        onChangeText={(reason) => patch({ reason })}
        multiline
        maxLength={REASON_MAX}
        errorText={errors.reason}
        ref={fieldRef("reason")}
        testID="budget-correct-reason"
      />
    </>
  );
}

/**
 * Finance puts right an amount the family approved, with the reason (AC-36.2). The family reads the new
 * amount; why it changed stays with the team.
 *
 *   <CorrectAmountSheet projectId={wedding.id} line={line} open={isOpen} onClose={close} />
 */
export function CorrectAmountSheet(props: CorrectAmountSheetProps) {
  const form = useCorrection(props);
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title="Correct the amount"
      footer={
        <Button
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="budget-correct-save"
        >
          Save the correction
        </Button>
      }
      testID="budget-correct"
    >
      <Stack gap={4}>
        <Text>
          The family isn’t asked again, so use this only to put a mistake right. They read the new
          amount; the reason is the team’s alone.
        </Text>
        <CorrectionFields form={form} />
      </Stack>
    </Sheet>
  );
}
