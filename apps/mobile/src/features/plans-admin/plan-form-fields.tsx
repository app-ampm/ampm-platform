import { planType, planTypeLabel } from "@ampm/core";
import { Input, Select, Toggle } from "@ampm/ui";

import type { PlanForm } from "./use-plan-form";

const TYPE_OPTIONS = planType.options.map((value) => ({ value, label: planTypeLabel(value) }));

interface FieldsProps {
  readonly form: PlanForm;
  /** The key is set once, when the plan is created. */
  readonly isNew: boolean;
}

/** The plan's name, its key and its kind. */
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
          label="Short name for the system"
          helpText="It can’t be changed later"
          value={draft.planKey}
          onChangeText={(value) => update("planKey", value)}
          placeholder="e.g. discovery_plus"
          autoCapitalize="none"
          maxLength={64}
          errorText={errors.planKey}
          required
          testID="plan-key"
        />
      ) : null}
      <Select
        label="Kind of plan"
        value={draft.planType}
        options={TYPE_OPTIONS}
        onChange={(value) => update("planType", value)}
      />
    </>
  );
}

/** What a client pays, for how long, and whether it renews by itself. */
export function PlanTermsFields({ form: { draft, update, errors } }: Omit<FieldsProps, "isNew">) {
  return (
    <>
      <Input
        label="Price in rupees"
        value={draft.price}
        onChangeText={(value) => update("price", value)}
        placeholder="e.g. 75000"
        keyboardType="decimal-pad"
        errorText={errors.price}
        required
        testID="plan-price"
      />
      <Input
        label="How many days it runs"
        value={draft.termDays}
        onChangeText={(value) => update("termDays", value)}
        helpText="Needed before it goes on sale"
        keyboardType="number-pad"
        errorText={errors.termDays}
        testID="plan-term"
      />
      <Input
        label="Free days first, if any"
        value={draft.trialDays}
        onChangeText={(value) => update("trialDays", value)}
        keyboardType="number-pad"
        errorText={errors.trialDays}
        testID="plan-trial"
      />
      <Toggle
        label="Renews by itself"
        description="Off: clients choose to renew each time"
        value={draft.billingType === "recurring"}
        onValueChange={(value) => update("billingType", value ? "recurring" : "one_time")}
        testID="plan-billing"
      />
    </>
  );
}

/** The terms clients accept, and whether the plan is a demo. */
export function PlanTermsVersionFields({ form: { draft, update } }: Omit<FieldsProps, "isNew">) {
  return (
    <>
      <Input
        label="Version of the terms"
        value={draft.termsVersion}
        onChangeText={(value) => update("termsVersion", value)}
        placeholder="e.g. 2027-01"
        helpText="What clients say yes to. Needed before it goes on sale."
        maxLength={255}
        testID="plan-terms"
      />
      <Toggle
        label="For a demo only"
        description="Nobody is charged, and no real data shows"
        value={draft.isDemo}
        onValueChange={(value) => update("isDemo", value)}
        testID="plan-demo"
      />
    </>
  );
}
