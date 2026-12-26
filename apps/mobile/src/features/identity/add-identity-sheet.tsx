import { asksIdentityCountry, asksIdentityExpiry, identityDocumentKind } from "@ampm/core";
import { Button, Checkbox, DateInput, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import { ChosenFile } from "@/features/files/chosen-file";
import { guestName } from "@/features/guests/guests.format";
import { documentTypeTakes } from "@/features/hotels-admin/hotel-documents.format";
import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";

import { IDENTITY_KIND_WORDS } from "./identity.format";
import {
  HANDED_LABELS,
  useAddIdentityForm,
  type AddIdentityForm,
  type AddIdentityTarget,
} from "./use-add-identity-form";

const NAME_MAX = 60;

interface FieldsProps {
  readonly form: AddIdentityForm;
}

/** Whose it is; nothing to choose in a household of one. */
function WhoseField({ form, household }: FieldsProps & Pick<AddIdentityTarget, "household">) {
  const { draft, patch, errors } = form;
  if (household.guests.length < 2) return null;
  return (
    <Select
      label={HANDED_LABELS.guestId}
      required
      value={draft.guestId === "" ? null : draft.guestId}
      options={household.guests.map((guest) => ({ value: guest.id, label: guestName(guest) }))}
      onChange={(guestId) => patch({ guestId })}
      placeholder="Choose a guest"
      errorText={errors.guestId}
      testID="identity-guest"
    />
  );
}

function KindFields({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <MediaOptionPicker
        label={HANDED_LABELS.kind}
        required
        value={draft.kind === "" ? null : draft.kind}
        options={identityDocumentKind.options}
        optionLabel={(kind) => IDENTITY_KIND_WORDS[kind]}
        onChange={(kind) => patch({ kind })}
        errorText={errors.kind}
        testID="identity-kind"
      />
      {draft.kind === "other" ? (
        <Input
          label={HANDED_LABELS.otherName}
          required
          value={draft.otherName}
          onChangeText={(otherName) => patch({ otherName })}
          placeholder="e.g. Residence permit"
          errorText={errors.otherName}
          maxLength={NAME_MAX}
          ref={fieldRef("otherName")}
          testID="identity-otherName"
        />
      ) : null}
    </>
  );
}

function ReferenceField({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <Input
      label={HANDED_LABELS.reference}
      required
      value={draft.reference}
      onChangeText={(reference) => patch({ reference })}
      placeholder="e.g. 4821"
      helpText="Never the whole number"
      errorText={errors.reference}
      autoCapitalize="characters"
      autoCorrect={false}
      maxLength={4}
      ref={fieldRef("reference")}
      testID="identity-reference"
    />
  );
}

/** Where it is from and until when it is good, of a kind that says so. */
function WhereAndUntil({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      {asksIdentityCountry(draft.kind) ? (
        <Input
          label={HANDED_LABELS.issuingCountry}
          value={draft.issuingCountry}
          onChangeText={(issuingCountry) => patch({ issuingCountry })}
          placeholder="e.g. India"
          errorText={errors.issuingCountry}
          maxLength={NAME_MAX}
          ref={fieldRef("issuingCountry")}
          testID="identity-issuingCountry"
        />
      ) : null}
      {asksIdentityExpiry(draft.kind) ? (
        <DateInput
          label={HANDED_LABELS.expiresOn}
          value={draft.expiresOn}
          onChange={(expiresOn) => patch({ expiresOn })}
          helpText="If it says one"
          errorText={errors.expiresOn}
          ref={fieldRef("expiresOn")}
          testID="identity-expiresOn"
        />
      ) : null}
    </>
  );
}

/** Its picture, and that they agree to it. */
function PictureAndConsent({ form }: FieldsProps) {
  const { draft, patch, errors } = form;
  return (
    <>
      <ChosenFile
        label={HANDED_LABELS.file}
        file={draft.file}
        takes={documentTypeTakes("identity")}
        errorText={errors.file}
        onChoose={form.choose}
        testID="identity-file"
      />
      <Checkbox
        label={HANDED_LABELS.hasConsent}
        description="Until 30 days after they check out"
        checked={draft.hasConsent}
        onCheckedChange={(hasConsent) => patch({ hasConsent })}
        errorText={errors.hasConsent}
        testID="identity-consent"
      />
    </>
  );
}

/**
 * Keep an identity document that a guest handed the team, such as a child's (TW-51, AC-10.9, D-393): whose and what it
 * is, the last four of its number, its picture, and that they agree to it.
 *
 *   <AddIdentitySheet household={household} isOpen={isAdding} onClose={close} />
 */
export function AddIdentitySheet({ household, isOpen, onClose }: AddIdentityTarget) {
  const form = useAddIdentityForm({ household, isOpen, onClose });
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title="Add an identity document"
      asksBeforeClosing={!form.isPending}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="identity-save">
          Add it
        </Button>
      }
      testID="identity-add-sheet"
    >
      <Stack gap={4}>
        <Text tone="muted">AMPM never takes an Aadhaar card.</Text>
        <WhoseField form={form} household={household} />
        <KindFields form={form} />
        <ReferenceField form={form} />
        <WhereAndUntil form={form} />
        <PictureAndConsent form={form} />
      </Stack>
    </Sheet>
  );
}
