import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { hotelInfoRequestKind, type HotelFormMode } from "@ampm/core";
import { Input, Stack, Text, Toggle } from "@ampm/ui";

import { MediaOptionPicker } from "../hotels-admin/media-option-picker";
import { FormModeNotice } from "./form-mode-notice";
import type { RequestDraft, RequestErrors } from "./info-request.form";
import { infoRequestKindLabel } from "./info-requests.format";

/*
 * The fields the Send request and Invite a new hotel sheets share (D-188 §7; plan §8): who the link goes
 * to and whether AMPM emails it, under the hotel form's mode; the round, the label and the note, which the
 * hotel sees; AMPM's own reference (the official website and the switchboard with its source), which it
 * does not; and the Super Admin's test switch.
 */

type Patch = (next: Partial<RequestDraft>) => void;

interface FieldsProps {
  readonly draft: RequestDraft;
  readonly patch: Patch;
  readonly errors: RequestErrors;
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <Stack gap={3}>
      <Text variant="subheading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/** The recipient, "Email it" and what the mode makes of it. */
export function RecipientFields({
  draft,
  patch,
  errors,
  mode,
}: FieldsProps & { readonly mode: UseQueryResult<HotelFormMode> }) {
  return (
    <Section title="Who gets it">
      <Input
        label="Who it goes to"
        value={draft.recipientName}
        onChangeText={(recipientName) => patch({ recipientName })}
        errorText={errors.recipientName}
        autoCapitalize="words"
        testID="request-recipient-name"
      />
      <Input
        label="Their email"
        helpText="The person at the hotel who will fill it in."
        value={draft.recipientEmail}
        onChangeText={(recipientEmail) => patch({ recipientEmail })}
        errorText={errors.recipientEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        testID="request-recipient-email"
      />
      <Toggle
        label="Email it to them"
        description="Otherwise you copy the link and send it yourself."
        value={draft.emailIt}
        onValueChange={(emailIt) => patch({ emailIt })}
        testID="request-email-it"
      />
      <FormModeNotice mode={mode} isTest={draft.isTest} />
    </Section>
  );
}

/** The round: onboarding or a refresh for an existing hotel; a new hotel's is its onboarding. */
function RoundField({
  draft,
  patch,
  showKind,
}: Pick<FieldsProps, "draft" | "patch"> & { readonly showKind: boolean }) {
  if (!showKind) {
    return (
      <Text variant="bodySmall" tone="muted">
        This is the hotel’s first form.
      </Text>
    );
  }
  return (
    <MediaOptionPicker
      label="First form or an update"
      value={draft.kind}
      options={hotelInfoRequestKind.options}
      optionLabel={infoRequestKindLabel}
      onChange={(kind) => patch({ kind })}
      testID="request-kind"
    />
  );
}

/** The round (an existing hotel's only), and the label and note the hotel sees. */
export function RequestDetailFields({
  draft,
  patch,
  errors,
  showKind,
}: FieldsProps & { readonly showKind: boolean }) {
  return (
    <Section title="What it says">
      <RoundField draft={draft} patch={patch} showKind={showKind} />
      <Input
        label="What we call the hotel"
        helpText="The hotel sees this in the email and on the form, instead of our name for it."
        value={draft.displayLabel}
        onChangeText={(displayLabel) => patch({ displayLabel })}
        errorText={errors.displayLabel}
        testID="request-label"
      />
      <Input
        label="Note to the hotel"
        helpText="The hotel sees this on the form’s first page, so keep our own notes out of it."
        value={draft.staffNote}
        onChangeText={(staffNote) => patch({ staffNote })}
        errorText={errors.staffNote}
        multiline
        testID="request-note"
      />
    </Section>
  );
}

/** AMPM's own reference for its checks: the official website and the switchboard with its source. */
export function ReferenceFields({ draft, patch, errors }: FieldsProps) {
  return (
    <Section title="For our own checks">
      <Input
        label="The hotel’s own website"
        value={draft.officialWebsite}
        onChangeText={(officialWebsite) => patch({ officialWebsite })}
        errorText={errors.officialWebsite}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="e.g. https://www.hotel.example"
        testID="request-official-website"
      />
      <Input
        label="Its main phone number"
        value={draft.switchboardPhone}
        onChangeText={(switchboardPhone) => patch({ switchboardPhone })}
        errorText={errors.switchboardPhone}
        keyboardType="phone-pad"
        placeholder="e.g. +91 141 234 5678"
        testID="request-switchboard"
      />
      <Input
        label="Where the number came from"
        helpText="Needed with the number, such as the hotel’s own website."
        value={draft.switchboardSource}
        onChangeText={(switchboardSource) => patch({ switchboardSource })}
        errorText={errors.switchboardSource}
        testID="request-switchboard-source"
      />
    </Section>
  );
}

/** Whether the test switch shows (the Super Admin's) and may be turned on (a draft or new hotel). */
export interface TestSwitch {
  readonly shown: boolean;
  /** Why it may not be turned on here; undefined when it may. */
  readonly refusal?: string | undefined;
}

/** The Super Admin's test request switch; off and held where the hotel is not a draft. */
export function TestRequestToggle({
  draft,
  patch,
  test,
}: Pick<FieldsProps, "draft" | "patch"> & { readonly test: TestSwitch }) {
  if (!test.shown) return null;
  return (
    <Toggle
      label="This is a test"
      description={
        test.refusal ??
        "A test works while hotel forms are being tested, and stays out of the list."
      }
      value={draft.isTest}
      onValueChange={(isTest) => patch({ isTest })}
      disabled={test.refusal !== undefined}
      testID="request-is-test"
    />
  );
}
