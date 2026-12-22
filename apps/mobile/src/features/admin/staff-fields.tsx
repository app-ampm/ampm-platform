import { Input, Stack } from "@ampm/ui";

import type { StaffDraft, StaffDraftErrors } from "./staff-form";

export interface StaffFieldsProps {
  readonly draft: StaffDraft;
  readonly onChange: (patch: Partial<StaffDraft>) => void;
  readonly errors: StaffDraftErrors;
  /** Said under the email: what it is for, or what changing it does. */
  readonly emailHelp?: string | undefined;
  /** What the fields' test ids start with ("invite" gives `invite-name`). */
  readonly testIDPrefix: string;
}

/** The email they sign in with. */
function EmailField({ draft, onChange, errors, emailHelp, testIDPrefix }: StaffFieldsProps) {
  return (
    <Input
      label="Email"
      required
      value={draft.email}
      onChangeText={(email) => onChange({ email })}
      placeholder="e.g. eva@example.com"
      helpText={emailHelp}
      errorText={errors.email}
      keyboardType="email-address"
      autoCapitalize="none"
      autoComplete="email"
      testID={`${testIDPrefix}-email`}
    />
  );
}

/**
 * A colleague's name, email and optional phone, to invite them or to correct them.
 *
 *   <StaffFields draft={draft} onChange={patch} errors={errors} testIDPrefix="invite" />
 */
export function StaffFields(props: StaffFieldsProps) {
  const { draft, onChange, errors, testIDPrefix } = props;
  return (
    <Stack gap={3}>
      <Input
        label="Name"
        required
        value={draft.name}
        onChangeText={(name) => onChange({ name })}
        placeholder="e.g. Eva Menon"
        errorText={errors.name}
        autoCapitalize="words"
        testID={`${testIDPrefix}-name`}
      />
      <EmailField {...props} />
      <Input
        label="Phone"
        value={draft.phone}
        onChangeText={(phone) => onChange({ phone })}
        placeholder="e.g. +91 98000 00000"
        keyboardType="phone-pad"
        helpText="Optional"
        testID={`${testIDPrefix}-phone`}
      />
    </Stack>
  );
}
