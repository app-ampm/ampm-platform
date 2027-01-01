import { indiaDay, type ContactPreference } from "@ampm/core";
import { Button, Checkbox, DateRangeField, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useDestinationOptions, useSourceOptions } from "./lead-pickers";
import { NEW_LEAD_LABELS as LABELS } from "./new-lead.form";
import { useNewLeadForm, type NewLeadForm } from "./use-new-lead-form";

const NO_CHOICE = "none";
const PREFERENCE_OPTIONS = [
  { value: NO_CHOICE, label: "No preference" },
  { value: "phone", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
] as const;

const NO_DATES_PRESETS = [{ key: "all", label: "No dates yet" }] as const;

const isPreference = (value: string): value is ContactPreference =>
  value === "phone" || value === "whatsapp" || value === "email";

/** Who the lead is and where they came from. */
function WhoFields({ form }: { readonly form: NewLeadForm }) {
  const { draft, errors, patch, fieldRef } = form;
  const sources = useSourceOptions();
  return (
    <>
      <Input
        label={LABELS.name}
        ref={fieldRef("name")}
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={errors.name}
        testID="new-lead-name"
      />
      <Select
        label={LABELS.source}
        ref={fieldRef("source")}
        required
        value={draft.source}
        options={sources}
        onChange={(source) => patch({ source })}
        placeholder="Where did they come from?"
        errorText={errors.source}
        sheetTitle="Source"
        testID="new-lead-source"
      />
    </>
  );
}

/** How to reach them: a phone or an email, and how they like to be contacted. */
function ContactFields({ form }: { readonly form: NewLeadForm }) {
  const { draft, errors, patch, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.phone}
        ref={fieldRef("phone")}
        value={draft.phone}
        onChangeText={(phone) => patch({ phone })}
        keyboardType="phone-pad"
        helpText="A phone or an email is needed."
        errorText={errors.phone}
        testID="new-lead-phone"
      />
      <Input
        label={LABELS.email}
        ref={fieldRef("email")}
        value={draft.email}
        onChangeText={(email) => patch({ email })}
        keyboardType="email-address"
        autoCapitalize="none"
        errorText={errors.email}
        testID="new-lead-email"
      />
      <Select
        label="Prefers"
        value={draft.contactPreference ?? NO_CHOICE}
        options={PREFERENCE_OPTIONS}
        onChange={(value) => patch({ contactPreference: isPreference(value) ? value : null })}
        sheetTitle="Prefers"
        testID="new-lead-preference"
      />
    </>
  );
}

/** The wedding as far as it is known: the dates and a destination. */
function WeddingFields({ form }: { readonly form: NewLeadForm }) {
  const { draft, errors, patch, fieldRef } = form;
  const destinations = useDestinationOptions();
  return (
    <>
      <DateRangeField
        label={LABELS.wedding}
        ref={fieldRef("wedding")}
        value={draft.wedding}
        onChange={(wedding) => patch({ wedding })}
        presets={NO_DATES_PRESETS}
        earliest={indiaDay(new Date())}
        errorText={errors.wedding}
        sheetTitle="Wedding dates"
        testID="new-lead-wedding"
      />
      <Select
        label="Destination"
        value={draft.destinationId ?? NO_CHOICE}
        options={[{ value: NO_CHOICE, label: "Not decided" }, ...destinations]}
        onChange={(value) => patch({ destinationId: value === NO_CHOICE ? null : value })}
        searchable
        sheetTitle="Destination"
        testID="new-lead-destination"
      />
    </>
  );
}

/** How big it is and what they want. */
function WishFields({ form }: { readonly form: NewLeadForm }) {
  const { draft, errors, patch, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.guestEstimate}
        ref={fieldRef("guestEstimate")}
        value={draft.guestEstimate}
        onChangeText={(guestEstimate) => patch({ guestEstimate })}
        keyboardType="number-pad"
        errorText={errors.guestEstimate}
        testID="new-lead-guests"
      />
      <Input
        label="What they are looking for"
        value={draft.requirements}
        onChangeText={(requirements) => patch({ requirements })}
        multiline
        testID="new-lead-requirements"
      />
    </>
  );
}

function NewLeadBody({ form }: { readonly form: NewLeadForm }) {
  return (
    <Stack gap={4}>
      <WhoFields form={form} />
      <ContactFields form={form} />
      <WeddingFields form={form} />
      <WishFields form={form} />
      <Checkbox
        checked={form.draft.assignToMe}
        onCheckedChange={(assignToMe) => form.patch({ assignToMe })}
        label="Assign it to me"
        description="Otherwise it waits, unassigned, at New."
        testID="new-lead-assign-me"
      />
    </Stack>
  );
}

export interface NewLeadSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * New lead (T2, TW-10, AC-01.4, D-234): a lead Sales take by hand from a call or an Instagram message,
 * with where it came from and how to reach them; it opens once added.
 *
 *   <NewLeadSheet open={adding} onClose={() => setAdding(false)} />
 */
export function NewLeadSheet({ open, onClose }: NewLeadSheetProps) {
  const form = useNewLeadForm(open, onClose);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New lead"
      footer={
        <Button fullWidth loading={form.pending} onPress={form.submit} testID="new-lead-submit">
          Add lead
        </Button>
      }
      testID="new-lead-sheet"
    >
      <NewLeadBody form={form} />
    </Sheet>
  );
}
