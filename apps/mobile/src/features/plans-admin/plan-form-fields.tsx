import { billingType, billingTypeLabel, planType, planTypeLabel } from "@ampm/core";
import { Input, Select, SegmentedControl, Stack, Text, Toggle } from "@ampm/ui";

import type { PlanForm } from "./use-plan-form";

const TYPE_OPTIONS = planType.options.map((value) => ({ value, label: planTypeLabel(value) }));
const BILLING_OPTIONS = billingType.options.map((value) => ({
  value,
  label: billingTypeLabel(value),
}));

interface FieldsProps {
  readonly form: PlanForm;
  /** The key is set once, when the plan is created. */
  readonly isNew: boolean;
}

/** One-time or recurring. */
function BillingField({ form: { draft, update } }: Omit<FieldsProps, "isNew">) {
  return (
    <Stack gap={2}>
      <Text variant="label">Billing</Text>
      <SegmentedControl
        options={BILLING_OPTIONS}
        value={draft.billingType}
        onChange={(value) => {
          const parsed = billingType.safeParse(value);
          if (parsed.success) update("billingType", parsed.data);
        }}
        accessibilityLabel="Billing"
        testID="plan-billing"
      />
    </Stack>
  );
}

/** The plan's name, key, type and billing. */
export function PlanIdentityFields({ form, isNew }: FieldsProps) {
  const { draft, update, errors } = form;
  return (
    <>
      <Input
        label="Name"
        value={draft.name}
        onChangeText={(value) => update("name", value)}
        maxLength={255}
        required
        testID="plan-name"
      />
      {isNew ? (
        <Input
          label="Key (fixed once created)"
          value={draft.planKey}
          onChangeText={(value) => update("planKey", value)}
          placeholder="discovery_plus"
          autoCapitalize="none"
          maxLength={64}
          errorText={errors.planKey}
          required
          testID="plan-key"
        />
      ) : null}
      <Select
        label="Type"
        value={draft.planType}
        options={TYPE_OPTIONS}
        onChange={(value) => update("planType", value)}
      />
      <BillingField form={form} />
    </>
  );
}

/** What a client pays, and for how long. */
export function PlanTermsFields({ form: { draft, update, errors } }: Omit<FieldsProps, "isNew">) {
  return (
    <>
      <Input
        label="Price in rupees"
        value={draft.price}
        onChangeText={(value) => update("price", value)}
        placeholder="75000"
        keyboardType="decimal-pad"
        errorText={errors.price}
        required
        testID="plan-price"
      />
      <Input
        label="Days the plan runs"
        value={draft.termDays}
        onChangeText={(value) => update("termDays", value)}
        helpText="Needed before a one-time plan is published"
        keyboardType="number-pad"
        errorText={errors.termDays}
        testID="plan-term"
      />
      <Input
        label="Trial days (optional)"
        value={draft.trialDays}
        onChangeText={(value) => update("trialDays", value)}
        keyboardType="number-pad"
        errorText={errors.trialDays}
        testID="plan-trial"
      />
    </>
  );
}

/** The terms clients accept, and whether the plan is a demo. */
export function PlanTermsVersionFields({ form: { draft, update } }: Omit<FieldsProps, "isNew">) {
  return (
    <>
      <Input
        label="Terms version"
        value={draft.termsVersion}
        onChangeText={(value) => update("termsVersion", value)}
        placeholder="2027-01"
        helpText="The terms clients accept; needed before publishing"
        maxLength={255}
        testID="plan-terms"
      />
      <Toggle
        label="Demo plan (never charges, never real data)"
        value={draft.isDemo}
        onValueChange={(value) => update("isDemo", value)}
        testID="plan-demo"
      />
    </>
  );
}
