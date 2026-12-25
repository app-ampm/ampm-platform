import type { RefCallback } from "react";

import type { GuestFunction } from "@ampm/core";
import { Columns, Input, SegmentedControl, Select, Stack, Text } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";

import { FunctionPicks } from "./function-picks";
import { GUEST_LABELS, NOT_ASKED, type Faults, type GuestDraft } from "./guest-form";
import { FOOD_WORDS, optionsOf } from "./guests.format";

export const AGE_BANDS = [
  { value: "adult", label: "Adult" },
  { value: "child", label: "Child" },
  { value: "infant", label: "Infant" },
] as const;

export const FOOD_OPTIONS = [
  { value: NOT_ASKED, label: "Not asked yet" } as const,
  ...optionsOf(FOOD_WORDS),
];

export interface GuestFieldsProps {
  readonly draft: GuestDraft;
  readonly patch: (next: Partial<GuestDraft>) => void;
  /** By field, as `checkGuest` answers. */
  readonly errors: Faults;
  readonly fieldRef?: ((field: string) => RefCallback<FieldNode>) | undefined;
  readonly testID: string;
}

type TextField = {
  [Field in keyof GuestDraft]: GuestDraft[Field] extends string ? Field : never;
}[keyof GuestDraft] &
  keyof typeof GUEST_LABELS;

/** What an `Input` needs of one of the text fields. */
function useField({ draft, patch, errors, fieldRef, testID }: GuestFieldsProps) {
  return (field: Exclude<TextField, "ageBand" | "dietaryPreference">) => ({
    label: GUEST_LABELS[field],
    value: draft[field],
    onChangeText: (value: string) => patch({ [field]: value }),
    errorText: errors[field],
    ref: fieldRef?.(field),
    testID: `${testID}-${field}`,
  });
}

export function GuestNameFields(props: GuestFieldsProps) {
  const field = useField(props);
  return (
    <Columns at="md" gap={3}>
      <Input key="first" {...field("firstName")} autoCapitalize="words" required />
      <Input key="last" {...field("lastName")} autoCapitalize="words" />
    </Columns>
  );
}

/** Adult, child or infant; and a child's age, for the kitchen and the seats. */
export function GuestAgeFields(props: GuestFieldsProps) {
  const { draft, patch, testID } = props;
  const field = useField(props);
  return (
    <Stack gap={3}>
      <SegmentedControl
        accessibilityLabel={GUEST_LABELS.ageBand}
        options={AGE_BANDS}
        value={draft.ageBand}
        onChange={(value) => {
          const band = AGE_BANDS.find((each) => each.value === value);
          if (band) patch({ ageBand: band.value });
        }}
        fullWidth
        testID={`${testID}-ageBand`}
      />
      {draft.ageBand === "child" ? (
        <Input {...field("age")} keyboardType="number-pad" maxLength={2} />
      ) : null}
    </Stack>
  );
}

export function GuestFoodField({ draft, patch, testID }: GuestFieldsProps) {
  return (
    <Select
      label={GUEST_LABELS.dietaryPreference}
      value={draft.dietaryPreference}
      options={FOOD_OPTIONS}
      onChange={(dietaryPreference) => patch({ dietaryPreference })}
      testID={`${testID}-food`}
    />
  );
}

/** How AMPM reaches them. */
export function GuestContactFields(props: GuestFieldsProps) {
  const field = useField(props);
  return (
    <>
      <Columns at="md" gap={3}>
        <Input key="phone" {...field("phone")} keyboardType="phone-pad" />
        <Input key="whatsapp" {...field("whatsappNumber")} keyboardType="phone-pad" />
      </Columns>
      <Input {...field("email")} keyboardType="email-address" autoCapitalize="none" />
    </>
  );
}

/** The rest of a person, none of which must be given. */
export function GuestMoreFields(props: GuestFieldsProps) {
  const field = useField(props);
  return (
    <>
      <Input {...field("relationToCouple")} placeholder="e.g. Groom’s cousin" />
      <Input {...field("salutation")} placeholder="e.g. Dr" autoCapitalize="words" />
      <Columns at="md" gap={3}>
        <Input key="city" {...field("city")} autoCapitalize="words" />
        <Input key="country" {...field("country")} autoCapitalize="words" />
      </Columns>
      <Input
        {...field("specialRequests")}
        placeholder="e.g. A room near the lift"
        helpText="What they are allergic to is written apart, where few people read it."
        multiline
      />
    </>
  );
}

export interface GuestAskFieldProps extends GuestFieldsProps {
  readonly functions: readonly GuestFunction[];
}

/** What a new person is asked to from the start; nothing for a wedding without functions. */
export function GuestAskField({ draft, patch, functions, testID }: GuestAskFieldProps) {
  if (functions.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text variant="label">{GUEST_LABELS.functionIds}</Text>
      <FunctionPicks
        functions={functions}
        picked={draft.functionIds}
        onChange={(functionIds) => patch({ functionIds })}
        testID={`${testID}-ask`}
      />
    </Stack>
  );
}
