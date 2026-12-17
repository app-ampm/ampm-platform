import { Button, Card, Checkbox, Input, Stack } from "@ampm/ui";

import type { NewRequestForm as NewRequestFormState } from "./new-request.form";

/** What the field groups read and write: the typed request, its setter and its inline errors. */
export interface RequestFieldsProps {
  readonly form: Pick<NewRequestFormState, "draft" | "update" | "errors">;
}

/** Check-in and check-out, each with its inline gold error, and whether the dates can move. */
export function StayFields({ form: { draft, update, errors } }: RequestFieldsProps) {
  return (
    <>
      <Input
        label="Check-in (YYYY-MM-DD)"
        value={draft.dateFrom}
        onChangeText={(value) => update("dateFrom", value)}
        placeholder="2027-02-14"
        autoCapitalize="none"
        errorText={errors.dateFrom}
        required
      />
      <Input
        label="Check-out (YYYY-MM-DD)"
        value={draft.dateTo}
        onChangeText={(value) => update("dateTo", value)}
        placeholder="2027-02-16"
        autoCapitalize="none"
        errorText={errors.dateTo}
        required
      />
      <Checkbox
        label="My dates are flexible"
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
        label="Approx. guests"
        value={draft.guests}
        onChangeText={(value) => update("guests", value)}
        placeholder="120"
        keyboardType="number-pad"
        required
      />
      <Input
        label="Rooms needed (optional)"
        value={draft.rooms}
        onChangeText={(value) => update("rooms", value)}
        placeholder="40"
        keyboardType="number-pad"
        maxLength={4}
        errorText={errors.rooms}
      />
      <Input
        label="Functions (optional)"
        value={draft.functions}
        onChangeText={(value) => update("functions", value)}
        placeholder="Sangeet, wedding, reception"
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
        placeholder="500000"
        keyboardType="number-pad"
        maxLength={12}
        errorText={errors.budgetMin}
      />
      <Input
        label="Budget to (₹, optional)"
        value={draft.budgetMax}
        onChangeText={(value) => update("budgetMax", value)}
        placeholder="800000"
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
        placeholder="WhatsApp, evenings after 6pm"
        maxLength={255}
      />
      <Input
        label="Anything else we should know? (optional)"
        value={draft.notes}
        onChangeText={(value) => update("notes", value)}
        placeholder="Catering, suppliers, must-have amenities"
        multiline
        maxLength={4000}
      />
    </>
  );
}

/**
 * The CP-07 form on one glass card: the stay, the party, then the screen's one gold action, disabled
 * until the request is valid and busy while it is sent.
 */
export function NewRequestForm({
  form,
  submitLabel = "Send request",
}: {
  readonly form: NewRequestFormState;
  /** The button's words: the client sends their request; staff raise it for them (D-225). */
  readonly submitLabel?: string;
}) {
  return (
    <Card padding="lg">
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
          {submitLabel}
        </Button>
      </Stack>
    </Card>
  );
}
