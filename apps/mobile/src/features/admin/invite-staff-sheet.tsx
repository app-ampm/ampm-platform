import { useState } from "react";

import { useInviteStaffUser } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

/** A pragmatic check so the field catches an obvious typo; the server re-validates the address. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface InviteDraft {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
}

const EMPTY_DRAFT: InviteDraft = { name: "", email: "", phone: "" };

export interface InviteStaffSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

function inviteErrorTitle(error: unknown): string {
  return isAppError(error) && error.code === "conflict"
    ? "Someone on the team already uses that email"
    : "We couldn’t send the invite";
}

/** The invite form's state, validation and submission; kept out of the view so each stays small. */
function useInviteForm(onClose: () => void) {
  const toast = useToast();
  const invite = useInviteStaffUser();
  const [draft, setDraft] = useState<InviteDraft>(EMPTY_DRAFT);
  const [showErrors, setShowErrors] = useState(false);
  const name = draft.name.trim();
  const email = draft.email.trim();
  const close = (): void => {
    setDraft(EMPTY_DRAFT);
    setShowErrors(false);
    onClose();
  };
  const onSuccess = (user: { email: string }): void => {
    toast.show({ title: `Invite sent to ${user.email}`, tone: "success" });
    close();
  };
  const submit = (): void => {
    if (invite.isPending) return;
    if (name.length === 0 || !EMAIL.test(email)) return setShowErrors(true);
    const phone = draft.phone.trim();
    invite.mutate(
      { name, email, ...(phone.length > 0 ? { phone } : {}) },
      {
        onSuccess,
        onError: (error) => toast.show({ title: inviteErrorTitle(error), tone: "danger" }),
      },
    );
  };
  return {
    draft,
    set: (patch: Partial<InviteDraft>): void => setDraft((prev) => ({ ...prev, ...patch })),
    nameError: showErrors && name.length === 0 ? "Enter their name" : undefined,
    emailError: showErrors && !EMAIL.test(email) ? "Enter an email address that works" : undefined,
    pending: invite.isPending,
    submit,
    close,
  };
}

interface InviteFieldsProps {
  readonly draft: InviteDraft;
  readonly set: (patch: Partial<InviteDraft>) => void;
  readonly nameError: string | undefined;
  readonly emailError: string | undefined;
}

/** Name, email and an optional phone. */
function InviteFields({ draft, set, nameError, emailError }: InviteFieldsProps) {
  return (
    <Stack gap={3}>
      <Text tone="muted">
        We email them a link to choose a password and set up their sign-in code. Give them a role on
        their page once they’re added.
      </Text>
      <Input
        label="Name"
        required
        value={draft.name}
        onChangeText={(value) => set({ name: value })}
        placeholder="Eva Menon"
        errorText={nameError}
        autoCapitalize="words"
        testID="invite-name"
      />
      <Input
        label="Email"
        required
        value={draft.email}
        onChangeText={(value) => set({ email: value })}
        placeholder="eva@example.com"
        errorText={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        testID="invite-email"
      />
      <Input
        label="Phone"
        value={draft.phone}
        onChangeText={(value) => set({ phone: value })}
        placeholder="+91 98000 00000"
        keyboardType="phone-pad"
        helpText="Optional"
        testID="invite-phone"
      />
    </Stack>
  );
}

/**
 * Invites someone to the team (Admin-People): their name, their email and a phone number if we have it.
 * They stay `invited` until they take up the emailed link. A toast confirms and the list refreshes; an
 * email already in use is named rather than shown as a general failure.
 *
 *   <InviteStaffSheet open={open} onClose={() => setOpen(false)} />
 */
export function InviteStaffSheet({ open, onClose }: InviteStaffSheetProps) {
  const { draft, set, nameError, emailError, pending, submit, close } = useInviteForm(onClose);
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Invite someone"
      testID="invite-staff"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="invite-staff-submit">
          Send the invite
        </Button>
      }
    >
      <InviteFields draft={draft} set={set} nameError={nameError} emailError={emailError} />
    </Sheet>
  );
}
