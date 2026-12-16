import { useState } from "react";

import { useCorrectHotelIntakeContributor } from "@ampm/api-client";
import type { HotelIntakeContributor, HotelIntakeContributorCorrection } from "@ampm/core";
import { Button, Callout, Input, Sheet, Stack, useToast } from "@ampm/ui";

import {
  correctionDraftOf,
  correctionErrors,
  correctionOf,
  refusalMessage,
  type CorrectionDraft,
  type CorrectionErrors,
} from "./contributors.format";

/** A draft's correction, or why it cannot go: nothing changed, or the fields the rules refuse. */
function checkCorrection(
  contributor: HotelIntakeContributor,
  draft: CorrectionDraft,
):
  | { readonly body: HotelIntakeContributorCorrection }
  | { readonly errors: CorrectionErrors; readonly form?: string | undefined } {
  const body = correctionOf(contributor, draft);
  if (!body) return { errors: {}, form: "Change at least one of the name, designation or mobile" };
  const checked = correctionErrors(body);
  if (checked.form || Object.keys(checked.errors).length > 0) return checked;
  return { body };
}

/** The correction's state: the draft seeded from the record each time it opens, and its errors. */
function useCorrection(
  contributor: HotelIntakeContributor | null,
  onDone: (updated: HotelIntakeContributor) => void,
) {
  const toast = useToast();
  const correct = useCorrectHotelIntakeContributor();
  const [seeded, setSeeded] = useState<HotelIntakeContributor | null>(null);
  const [draft, setDraft] = useState<CorrectionDraft | null>(null);
  const [errors, setErrors] = useState<CorrectionErrors>({});
  const [form, setForm] = useState<string | undefined>(undefined);
  if (contributor !== seeded) {
    setSeeded(contributor);
    setDraft(contributor ? correctionDraftOf(contributor) : null);
    setErrors({});
    setForm(undefined);
  }
  const patch = (key: keyof CorrectionDraft, value: string): void => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setForm(undefined);
  };
  const onSuccess = (updated: HotelIntakeContributor): void => {
    toast.show({ title: "Details corrected", tone: "success" });
    onDone(updated);
  };
  const submit = (): void => {
    if (!contributor || !draft || correct.isPending) return;
    const checked = checkCorrection(contributor, draft);
    if (!("body" in checked)) {
      setErrors(checked.errors);
      return setForm(checked.form);
    }
    const onError = (error: unknown) =>
      setForm(refusalMessage(error, "Could not correct the details"));
    correct.mutate({ id: contributor.id, body: checked.body }, { onSuccess, onError });
  };
  return { draft, errors, form, patch, submit, pending: correct.isPending };
}

interface FieldsProps {
  readonly draft: CorrectionDraft;
  readonly errors: CorrectionErrors;
  readonly form: string | undefined;
  readonly patch: (key: keyof CorrectionDraft, value: string) => void;
}

function CorrectionFields({ draft, errors, form, patch }: FieldsProps) {
  return (
    <Stack gap={3}>
      {form ? (
        <Callout kind="danger" title={form} blur={false} testID="contributor-correct-refusal" />
      ) : null}
      <Input
        label="Name"
        value={draft.fullName}
        onChangeText={(value) => patch("fullName", value)}
        errorText={errors.fullName}
        testID="contributor-correct-name"
      />
      <Input
        label="Designation"
        value={draft.designation}
        onChangeText={(value) => patch("designation", value)}
        errorText={errors.designation}
        testID="contributor-correct-designation"
      />
      <Input
        label="Mobile"
        helpText="With its country code, as +91 98765 43210."
        keyboardType="phone-pad"
        value={draft.phone}
        onChangeText={(value) => patch("phone", value)}
        errorText={errors.phone}
        testID="contributor-correct-phone"
      />
    </Stack>
  );
}

export interface ContributorCorrectSheetProps {
  /** The contributor to correct; null when closed. */
  readonly contributor: HotelIntakeContributor | null;
  readonly onClose: () => void;
  /** After a correction, with the contributor as the server now holds them. */
  readonly onDone: (updated: HotelIntakeContributor) => void;
}

/**
 * Correct a contributor's name, designation or mobile (Slice 14d, D-201): only what changed is sent,
 * checked against the form's own rules first; a refusal (masked meanwhile, or the mobile taken by another
 * person on the request) shows the API's message. Audited on the server with the fields changed.
 *
 *   <ContributorCorrectSheet contributor={correcting} onClose={back} onDone={showUpdated} />
 */
export function ContributorCorrectSheet({
  contributor,
  onClose,
  onDone,
}: ContributorCorrectSheetProps) {
  const state = useCorrection(contributor, onDone);
  return (
    <Sheet
      open={contributor !== null}
      onClose={onClose}
      title="Correct details"
      size="full"
      footer={
        <Button
          fullWidth
          loading={state.pending}
          onPress={state.submit}
          testID="contributor-correct-submit"
        >
          Save correction
        </Button>
      }
      testID="contributor-correct-sheet"
    >
      {state.draft ? (
        <CorrectionFields
          draft={state.draft}
          errors={state.errors}
          form={state.form}
          patch={state.patch}
        />
      ) : null}
    </Sheet>
  );
}
