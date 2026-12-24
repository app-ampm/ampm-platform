import { indiaDay } from "@ampm/core";
import { Button, DateInput, Input, InternalPanel, Select, Sheet, Stack, Text } from "@ampm/ui";

import { percentText } from "@/features/wedding-budget/budget.format";

import { marginOf, NO_QUOTE, PRICE_LABELS as LABELS, withQuote } from "./price-form";
import { usePriceForm, type PriceForm, type PriceSheetProps } from "./use-price-form";
import { quoteName } from "./vendor-prices.format";

const TITLE_MAX = 255;
const TEXT_MAX = 10_000;

interface FormOf {
  readonly form: PriceForm;
}

/** What it is for, and what the family pays. */
function AmountFields({ form: { draft, patch, errors, fieldRef } }: FormOf) {
  return (
    <>
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. Photography and film"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="price-title"
      />
      <Input
        label={LABELS.amount}
        required
        prefix="₹"
        placeholder="e.g. 690000"
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText="In rupees, taxes included"
        errorText={errors.amount}
        ref={fieldRef("amount")}
        testID="price-amount"
      />
    </>
  );
}

/** What they get for it, and until when. */
function OfferFields({ form: { draft, patch, errors, fieldRef } }: FormOf) {
  return (
    <>
      <Input
        label={LABELS.inclusions}
        multiline
        placeholder={"e.g. Two photographers for all three days\nAn album"}
        value={draft.inclusions}
        onChangeText={(inclusions) => patch({ inclusions })}
        helpText="One on each line"
        errorText={errors.inclusions}
        ref={fieldRef("inclusions")}
        testID="price-inclusions"
      />
      <Input
        label="Anything else they should know"
        multiline
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        maxLength={TEXT_MAX}
        testID="price-description"
      />
      <DateInput
        label={LABELS.validUntil}
        value={draft.validUntil}
        onChange={(validUntil) => patch({ validUntil })}
        earliest={indiaDay(new Date())}
        helpText="Leave it empty if the price has no last day"
        errorText={errors.validUntil}
        ref={fieldRef("validUntil")}
        testID="price-until"
      />
    </>
  );
}

/** What only the team reads: the quote it is built on, what it costs AMPM, and what that leaves. */
function CostFields({ form: { draft, patch, errors, quotes, setsCost, fieldRef } }: FormOf) {
  if (!setsCost) return null;
  const margin = marginOf(draft);
  return (
    <InternalPanel testID="price-internal">
      {quotes.length > 0 ? (
        <Select
          label="Built on their quote"
          value={draft.quoteId}
          options={[
            ...quotes.map((quote) => ({ value: quote.id, label: quoteName(quote) })),
            { value: NO_QUOTE, label: "None of them" },
          ]}
          onChange={(quoteId) => patch(withQuote(quoteId, quotes))}
          testID="price-quote"
        />
      ) : null}
      <Input
        label={LABELS.cost}
        prefix="₹"
        placeholder="e.g. 525000"
        value={draft.cost}
        onChangeText={(cost) => patch({ cost })}
        keyboardType="decimal-pad"
        helpText="In rupees: what AMPM pays them, taxes included"
        errorText={errors.cost}
        ref={fieldRef("cost")}
        testID="price-cost"
      />
      {margin === null ? null : (
        <Text weight="bold" testID="price-margin">{`Leaves us ${percentText(margin)}`}</Text>
      )}
    </InternalPanel>
  );
}

function titleOf({ target }: PriceForm): string {
  if (!target?.isNew) return "Change the price";
  return target.version ? `Write version ${target.version.versionNumber + 1}` : "Write a price";
}

/**
 * Write what the family is offered for a vendor's work, or change it before they see it (TW-39, D-332). A new version
 * starts from the last one, so only what is different is typed.
 *
 *   <PriceSheet wedding={wedding} target={target} onClose={close} />
 */
export function PriceSheet(props: PriceSheetProps) {
  const form = usePriceForm(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={titleOf(form)}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="price-save">
          Save the draft
        </Button>
      }
      testID="price-sheet"
    >
      <Stack gap={4}>
        <AmountFields form={form} />
        <OfferFields form={form} />
        <CostFields form={form} />
      </Stack>
    </Sheet>
  );
}
