import { indiaDay, type ContactPreference } from "@ampm/core";
import { Button, Checkbox, DateRangeField, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useDestinationOptions, useSourceOptions } from "./lead-pickers";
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
  const { draft, errors, patch } = form;
  const sources = useSourceOptions();
  return (
    <>
      <Input
        label="Name"
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={errors.name}
        testID="new-lead-name"
      />
      <Select
        label="Source"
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
  const { draft, errors, patch } = form;
  return (
    <>
      <Input
        label="Phone"
        value={draft.phone}
        onChangeText={(phone) => patch({ phone })}
        keyboardType="phone-pad"
        helpText="A phone or an email is needed."
        errorText={errors.phone}
        testID="new-lead-phone"
      />
      <Input
        label="Email"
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
  const { draft, errors, patch } = form;
  const destinations = useDestinationOptions();
  return (
    <>
      <DateRangeField
        label="Wedding dates"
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
  const { draft, errors, patch } = form;
  return (
    <>
      <Input
        label="Guests"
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

/** The sheet's content, mounted only while it is open so each opening starts empty. */
function NewLeadContent({ onClose }: { readonly onClose: () => void }) {
  const form = useNewLeadForm(onClose);
  const hasErrors = Object.keys(form.errors).length > 0;
  return (
    <>
      <NewLeadBody form={form} />
      {hasErrors ? (
        // The fields it speaks of may have scrolled away above.
        <Text tone="alert" accessibilityLiveRegion="polite" testID="new-lead-check">
          Something above still needs filling in or fixing.
        </Text>
      ) : null}
      <Button fullWidth loading={form.pending} onPress={form.submit} testID="new-lead-submit">
        Add lead
      </Button>
    </>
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
  return (
    <Sheet open={open} onClose={onClose} title="New lead" size="full" testID="new-lead-sheet">
      {open ? (
        <Stack gap={4}>
          <NewLeadContent onClose={onClose} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
