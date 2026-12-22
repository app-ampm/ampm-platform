import { indiaDay } from "@ampm/core";
import { Button, Checkbox, DateInput, Input, Stack } from "@ampm/ui";

import type { NewRequestForm as NewRequestFormState } from "./new-request.form";

/** What the field groups read and write: the typed request, its setter and its inline errors. */
export interface RequestFieldsProps {
  readonly form: Pick<NewRequestFormState, "draft" | "update" | "errors">;
}

/** The first and the last night, each with its own mistake under it, and whether the dates can move. */
export function StayFields({ form: { draft, update, errors } }: RequestFieldsProps) {
  return (
    <>
      <DateInput
        label="First night"
        value={draft.dateFrom}
        onChange={(value) => update("dateFrom", value)}
        earliest={indiaDay(new Date())}
        errorText={errors.dateFrom}
        required
        testID="request-first-night"
      />
      <DateInput
        label="Last night"
        value={draft.dateTo}
        onChange={(value) => update("dateTo", value)}
        earliest={draft.dateFrom}
        opensAt={draft.dateFrom}
        errorText={errors.dateTo}
        required
        testID="request-last-night"
      />
      <Checkbox
        label="The dates can move by a few days"
        checked={draft.datesFlexible}
        onCheckedChange={(checked) => update("datesFlexible", checked)}
      />
    </>
  );
}

/** The party size, the optional room count with its inline error, and optionally the functions. */
export function PartyFields({ form: { draft, update, errors } }: RequestFieldsProps) {
  return (
    <>
      <Input
        label="About how many guests"
        value={draft.guests}
        onChangeText={(value) => update("guests", value)}
        placeholder="e.g. 120"
        keyboardType="number-pad"
        required
        testID="request-guests"
      />
      <Input
        label="Rooms needed (optional)"
        value={draft.rooms}
        onChangeText={(value) => update("rooms", value)}
        placeholder="e.g. 40"
        keyboardType="number-pad"
        maxLength={4}
        errorText={errors.rooms}
      />
      <Input
        label="Functions (optional)"
        value={draft.functions}
        onChangeText={(value) => update("functions", value)}
        placeholder="e.g. sangeet, wedding, reception"
        multiline
        maxLength={2000}
      />
    </>
  );
}

/** The client's approximate budget for the stay, as an optional whole-rupee range (each inline-validated). */
export function BudgetFields({ form: { draft, update, errors } }: RequestFieldsProps) {
  return (
    <>
      <Input
        label="Budget from (₹, optional)"
        value={draft.budgetMin}
        onChangeText={(value) => update("budgetMin", value)}
        placeholder="e.g. 500000"
        keyboardType="number-pad"
        maxLength={12}
        errorText={errors.budgetMin}
      />
      <Input
        label="Budget to (₹, optional)"
        value={draft.budgetMax}
        onChangeText={(value) => update("budgetMax", value)}
        placeholder="e.g. 800000"
        keyboardType="number-pad"
        maxLength={12}
        errorText={errors.budgetMax}
      />
    </>
  );
}

/** How the client would like the hotel team to reach them, and anything else they want to add. */
export function ContactFields({ form: { draft, update } }: RequestFieldsProps) {
  return (
    <>
      <Input
        label="Preferred contact (optional)"
        value={draft.contactPreference}
        onChangeText={(value) => update("contactPreference", value)}
        placeholder="e.g. WhatsApp, evenings after 6pm"
        maxLength={255}
      />
      <Input
        label="Anything else we should know? (optional)"
        value={draft.notes}
        onChangeText={(value) => update("notes", value)}
        placeholder="e.g. catering, suppliers, must-have amenities"
        multiline
        maxLength={4000}
      />
    </>
  );
}

/**
 * The enquiry staff send for a client, inside a sheet (D-225, D-229): the stay, the party, the budget and
 * how to reach them, then its one gold action, disabled until the enquiry is valid and busy while it is
 * sent. The client's own is the ask page (`AssistanceRequestScreen`).
 *
 *   <NewRequestForm form={form} />
 */
export function NewRequestForm({ form }: { readonly form: NewRequestFormState }) {
  return (
    <Stack gap={4}>
      <StayFields form={form} />
      <PartyFields form={form} />
      <BudgetFields form={form} />
      <ContactFields form={form} />
      <Button
        fullWidth
        loading={form.isSubmitting}
        disabled={!form.canSubmit}
        onPress={form.submit}
        className="mt-1"
      >
        Send enquiry
      </Button>
    </Stack>
  );
}
