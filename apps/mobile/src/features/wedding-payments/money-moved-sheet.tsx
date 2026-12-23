import type { UseMutationResult } from "@tanstack/react-query";

import { indiaDay, type Money, type PaymentEntryInput } from "@ampm/core";
import {
  Button,
  Callout,
  DateInput,
  Input,
  InternalPanel,
  Select,
  Sheet,
  Stack,
  Text,
} from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkPaid,
  draftFromLeft,
  isOverpaid,
  METHOD_OPTIONS,
  PAID_FIELD_ORDER,
  PAID_LABELS as LABELS,
  paidBody,
  type PaidLimits,
} from "./payment-form";

const REFERENCE_MAX = 255;

export interface MoneyMovedSheetProps<Answer> extends PaidLimits {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title: string;
  /** What it is for, under the title. */
  readonly about: string;
  /** What is left to pay, which the amount starts as; null where nobody has said how much it is. */
  readonly left: Money | null;
  /** Said once more than is left is typed; left out where that is refused. */
  readonly overWords?: string | undefined;
  /** AMPM's own money, which no client reads. */
  readonly isInternal?: boolean | undefined;
  readonly write: Pick<
    UseMutationResult<Answer, Error, PaymentEntryInput>,
    "mutateAsync" | "isPending"
  >;
  /** The toast once it is written down. */
  readonly said: string;
  readonly testID: string;
}

function usePaidForm<Answer>(props: MoneyMovedSheetProps<Answer>) {
  const { isOpen, onClose, left, most, earliest, write, said } = props;
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(isOpen, left, draftFromLeft);
  const { blocked, fieldRef } = useBlockedSave(LABELS, PAID_FIELD_ORDER);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const check = () => checkPaid(draft, { most, earliest }, new Date());
  const submit = (): void => {
    if (!isOpen || write.isPending) return;
    const errors = check();
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    const body = paidBody(draft);
    if (body) change(write, body, () => ({ title: said, tone: "success" }));
  };
  return { draft, patch, errors: showErrors ? check() : null, fieldRef, submit };
}

type PaidForm = ReturnType<typeof usePaidForm>;

interface FieldsProps extends Pick<PaidLimits, "earliest"> {
  readonly form: PaidForm;
}

/** What the bank calls it, which is how the same transfer is told from another. */
function ReferenceField({ form: { draft, patch, errors, fieldRef } }: Pick<FieldsProps, "form">) {
  return (
    <Input
      label={LABELS.reference}
      required
      placeholder="e.g. the UTR of the transfer"
      value={draft.reference}
      onChangeText={(reference) => patch({ reference })}
      helpText="A UPI id, a cheque’s number, or a receipt’s for cash"
      errorText={errors?.reference}
      maxLength={REFERENCE_MAX}
      ref={fieldRef("reference")}
      testID="paid-reference"
    />
  );
}

function PaidFields({ form, earliest }: FieldsProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.amount}
        required
        prefix="₹"
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText="In rupees, as it left or reached the bank"
        errorText={errors?.amount}
        ref={fieldRef("amount")}
        testID="paid-amount"
      />
      <DateInput
        label={LABELS.paidOn}
        required
        value={draft.paidOn}
        onChange={(paidOn) => patch({ paidOn })}
        earliest={earliest}
        latest={indiaDay(new Date())}
        errorText={errors?.paidOn}
        ref={fieldRef("paidOn")}
        testID="paid-on"
      />
      <Select
        label="How"
        value={draft.method}
        options={METHOD_OPTIONS}
        onChange={(method) => patch({ method })}
        testID="paid-method"
      />
      <ReferenceField form={form} />
    </>
  );
}

/**
 * Write down money that has moved (D-325): in from a client, back to them, or out to a hotel or a vendor. Nothing
 * is paid from here. More than is owed can be written down where it can happen, and the sheet says so first.
 *
 *   <MoneyMovedSheet isOpen={isOpen} title="Write down a payment" left={left} write={receive} … />
 */
export function MoneyMovedSheet<Answer>(props: MoneyMovedSheetProps<Answer>) {
  const { isOpen, onClose, title, about, left, overWords, isInternal, write, testID } = props;
  const form = usePaidForm(props);
  const fields = <PaidFields form={form} earliest={props.earliest} />;
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <Button fullWidth loading={write.isPending} onPress={form.submit} testID={`${testID}-save`}>
          Write it down
        </Button>
      }
      testID={testID}
    >
      <Stack gap={4}>
        <Text tone="muted">{about}</Text>
        {isInternal ? <InternalPanel>{fields}</InternalPanel> : fields}
        {overWords && isOverpaid(form.draft.amount, left) ? (
          <Callout kind="warning" title="That’s more than is owed">
            {overWords}
          </Callout>
        ) : null}
      </Stack>
    </Sheet>
  );
}
