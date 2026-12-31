import { contactPreference, indiaDay, type WeddingDetailsView } from "@ampm/core";
import {
  Button,
  Callout,
  Card,
  DateInput,
  FormArea,
  Grid,
  Input,
  SegmentedControl,
  Stack,
  Text,
} from "@ampm/ui";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { useWeddingForm, type WeddingForm } from "./use-wedding-form";

const CONTACT_OPTIONS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Call" },
  { value: "email", label: "Email" },
] as const;

function CoupleFields({ form: { draft, update } }: { readonly form: WeddingForm }) {
  return (
    <>
      <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={4}>
        <Input
          label="Bride’s name"
          value={draft.brideName}
          onChangeText={(value) => update("brideName", value)}
          testID="wedding-bride"
          maxLength={120}
          autoComplete="off"
          required
        />
        <Input
          label="Groom’s name"
          value={draft.groomName}
          onChangeText={(value) => update("groomName", value)}
          testID="wedding-groom"
          maxLength={120}
          autoComplete="off"
          required
        />
      </Grid>
      <Input
        label="Where you’d like to marry"
        value={draft.preferredLocations}
        onChangeText={(value) => update("preferredLocations", value)}
        placeholder="e.g. Udaipur, Jaipur or Goa"
        maxLength={2000}
        multiline
        required
      />
    </>
  );
}

function WhenAndHowFields({ form: { draft, update, errors } }: { readonly form: WeddingForm }) {
  return (
    <>
      <Grid columns={{ base: 1, md: 2, lg: 2 }} gap={4}>
        <DateInput
          label="First date, if you know it"
          value={draft.dateFrom}
          onChange={(value) => update("dateFrom", value)}
          earliest={indiaDay(new Date())}
          errorText={errors.dateFrom}
        />
        <DateInput
          label="Last date"
          value={draft.dateTo}
          onChange={(value) => update("dateTo", value)}
          earliest={draft.dateFrom}
          opensAt={draft.dateFrom}
          errorText={errors.dateTo}
        />
      </Grid>
      <Stack gap={2}>
        <Text variant="label">Best way to reach you</Text>
        <SegmentedControl
          options={CONTACT_OPTIONS}
          value={draft.contactPreference}
          onChange={(value) => {
            const picked = contactPreference.safeParse(value);
            if (picked.success) update("contactPreference", picked.data);
          }}
          accessibilityLabel="Best way to reach you"
          fullWidth
        />
      </Stack>
    </>
  );
}

export interface WeddingDetailsFormProps {
  readonly details: WeddingDetailsView;
  /** Where the client goes once the details are saved. */
  readonly onSaved: () => void;
  /** The button's words: "Continue to payment" before paying, "Save" when editing. */
  readonly submitLabel: string;
  /** Its heading: "Your wedding" by default, "1. Is this right?" on a desk's payment page. */
  readonly title?: string | undefined;
}

/**
 * The "Your wedding" step (CP-11, Q2, D-218) on one paper card: who is marrying, where, roughly when,
 * and how to reach them, then the page's one gold action, disabled until the details are complete. The
 * page it stands on asks before a change is lost.
 */
export function WeddingDetailsForm({
  details,
  onSaved,
  submitLabel,
  title = "Your wedding",
}: WeddingDetailsFormProps) {
  const form = useWeddingForm(details);
  const page = useUnsavedPage(form.isChanged);
  return (
    <Card tone="paper" padding="lg" testID="wedding-form">
      <FormArea gap={4}>
        <Stack gap={1}>
          <Text variant="heading">{title}</Text>
          <Text tone="body">Tell us a little about it, so the right team can help.</Text>
        </Stack>
        <CoupleFields form={form} />
        <WhenAndHowFields form={form} />
        {form.needed ? (
          <Text variant="bodySmall" tone="muted" testID="wedding-needed">
            {form.needed}
          </Text>
        ) : null}
        {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
        <Button
          fullWidth
          loading={form.isSubmitting}
          disabled={!form.canSubmit}
          onPress={() => form.submit(() => page.moveOn(onSaved))}
          testID="wedding-submit"
        >
          {submitLabel}
        </Button>
      </FormArea>
      <UnsavedSheet {...page} />
    </Card>
  );
}
