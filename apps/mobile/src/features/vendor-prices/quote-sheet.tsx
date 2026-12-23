import { indiaDay } from "@ampm/core";
import { Button, DateInput, Input, InternalPanel, Sheet, Stack } from "@ampm/ui";

import { QUOTE_LABELS as LABELS } from "./quote-form";
import { useQuoteForm, type QuoteForm, type QuoteSheetProps } from "./use-quote-form";

const NOTES_MAX = 10_000;

function QuoteDays({ form: { draft, patch, errors, fieldRef } }: { readonly form: QuoteForm }) {
  return (
    <>
      <DateInput
        label={LABELS.receivedOn}
        required
        value={draft.receivedOn}
        onChange={(receivedOn) => patch({ receivedOn })}
        latest={indiaDay(new Date())}
        errorText={errors.receivedOn}
        ref={fieldRef("receivedOn")}
        testID="quote-came"
      />
      <DateInput
        label={LABELS.validUntil}
        value={draft.validUntil}
        onChange={(validUntil) => patch({ validUntil })}
        earliest={draft.receivedOn}
        helpText="Leave it empty if they gave no last day"
        errorText={errors.validUntil}
        ref={fieldRef("validUntil")}
        testID="quote-until"
      />
    </>
  );
}

/** How much, when it came and until when, and what to know of it: all of it the team's alone. */
function QuoteFields({ form }: { readonly form: QuoteForm }) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <InternalPanel>
      <Stack gap={4}>
        <Input
          label={LABELS.amount}
          required
          prefix="₹"
          placeholder="e.g. 525000"
          value={draft.amount}
          onChangeText={(amount) => patch({ amount })}
          keyboardType="decimal-pad"
          helpText="In rupees: what AMPM would pay them, taxes included"
          errorText={errors.amount}
          ref={fieldRef("amount")}
          testID="quote-amount"
        />
        <QuoteDays form={form} />
        <Input
          label="Notes"
          multiline
          value={draft.internalNotes}
          onChangeText={(internalNotes) => patch({ internalNotes })}
          placeholder="e.g. Without the album. Came by WhatsApp."
          maxLength={NOTES_MAX}
          testID="quote-notes"
        />
      </Stack>
    </InternalPanel>
  );
}

/**
 * Write down what a vendor asks AMPM for its work, or put it right (TW-62, D-332). The newest one is what the next
 * price is built on.
 *
 *   <QuoteSheet projectId={wedding.id} option={option} target={target} onClose={close} />
 */
export function QuoteSheet(props: QuoteSheetProps) {
  const form = useQuoteForm(props);
  const { isNew } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? `A quote from ${props.option.vendor.name}` : "Change the quote"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="quote-save">
          {isNew ? "Write it down" : "Save"}
        </Button>
      }
      testID="quote-sheet"
    >
      <QuoteFields form={form} />
    </Sheet>
  );
}
