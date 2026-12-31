import { indiaDay } from "@ampm/core";
import { DateInput, Input, InternalPanel, Select, Text } from "@ampm/ui";

import { FieldPair } from "@/features/hotels-admin/field-pair";
import { percentText } from "@/features/wedding-budget/budget.format";

import { marginOf, NO_QUOTE, PRICE_LABELS as LABELS, withQuote } from "./price-form";
import type { PriceForm } from "./use-price-form";
import { quoteName } from "./vendor-prices.format";

const TITLE_MAX = 255;
const TEXT_MAX = 10_000;

interface FormOf {
  readonly form: PriceForm;
}

/** What it is for, and what they get for it, in the words the family reads. */
function OfferFields({ form: { draft, patch, errors, fieldRef } }: FormOf) {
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
        label={LABELS.inclusions}
        multiline
        placeholder={"e.g. Two photographers for all three days\nAn album"}
        value={draft.inclusions}
        onChangeText={(inclusions) => patch({ inclusions })}
        helpText="The family reads this. One thing on each line"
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
    </>
  );
}

/** What the family pays, and until when. */
function AmountFields({ form: { draft, patch, errors, fieldRef } }: FormOf) {
  return (
    <FieldPair>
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
    </FieldPair>
  );
}

/** What only the team reads: the quote it is built on, what it costs AMPM, and what that leaves. */
function CostFields({ form: { draft, patch, errors, quotes, setsCost, fieldRef } }: FormOf) {
  if (!setsCost) return null;
  const margin = marginOf(draft);
  return (
    <InternalPanel label="Cost and margin. The family never sees this" testID="price-internal">
      <FieldPair>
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
      </FieldPair>
      {margin === null ? null : (
        <Text
          weight="semibold"
          tone="primary"
          className="text-md"
          testID="price-margin"
        >{`Leaves us ${percentText(margin)}`}</Text>
      )}
    </InternalPanel>
  );
}

/**
 * The fields of a version of a vendor's price (AOfferEdit): what the family reads, what it pays and until when, and
 * behind a lock what it costs AMPM, for who sets that.
 *
 *   <PriceFields form={form} />
 */
export function PriceFields({ form }: FormOf) {
  return (
    <>
      <OfferFields form={form} />
      <AmountFields form={form} />
      <CostFields form={form} />
    </>
  );
}
