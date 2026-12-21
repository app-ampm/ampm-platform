import { useState } from "react";

import { useInviteStaffUser } from "@ampm/api-client";
import { Button, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { inviteToast } from "./admin.format";
import { StaffFields } from "./staff-fields";
import {
  EMPTY_STAFF_DRAFT,
  hasStaffDraftErrors,
  staffDraftErrors,
  staffSaveErrorTitle,
  type StaffDraft,
  type StaffDraftErrors,
} from "./staff-form";

/** What the invite sends: tidied, and a phone number only when there is one. */
function inviteRequest(draft: StaffDraft): { name: string; email: string; phone?: string } {
  const phone = draft.phone.trim();
  return {
    name: draft.name.trim(),
    email: draft.email.trim(),
    ...(phone.length > 0 ? { phone } : {}),
  };
}

const NO_ERRORS: StaffDraftErrors = { name: undefined, email: undefined };

export interface InviteStaffSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The invite form's state, validation and submission; kept out of the view so each stays small. */
function useInviteForm(onClose: () => void) {
  const toast = useToast();
  const invite = useInviteStaffUser();
  const [draft, setDraft] = useState<StaffDraft>(EMPTY_STAFF_DRAFT);
  const [showErrors, setShowErrors] = useState(false);
  const errors = staffDraftErrors(draft);
  const close = (): void => {
    setDraft(EMPTY_STAFF_DRAFT);
    setShowErrors(false);
    onClose();
  };
  const submit = (): void => {
    if (invite.isPending) return;
    if (hasStaffDraftErrors(errors)) return setShowErrors(true);
    invite.mutate(inviteRequest(draft), {
      onSuccess: (user) => {
        toast.show(inviteToast(user));
        close();
      },
      onError: (error) =>
        toast.show({
          title: staffSaveErrorTitle(error, "We couldn’t send the invite"),
          tone: "danger",
        }),
    });
  };
  return {
    draft,
    set: (patch: Partial<StaffDraft>): void => setDraft((prev) => ({ ...prev, ...patch })),
    errors: showErrors ? errors : NO_ERRORS,
    pending: invite.isPending,
    submit,
    close,
  };
}

/**
 * Invites someone to the team (Admin-People): their name, their email and a phone number if we have it.
 * They stay `invited` until they take up the emailed link. A toast confirms and the list refreshes; an
 * email already in use is named rather than shown as a general failure.
 *
 *   <InviteStaffSheet open={open} onClose={() => setOpen(false)} />
 */
export function InviteStaffSheet({ open, onClose }: InviteStaffSheetProps) {
  const { draft, set, errors, pending, submit, close } = useInviteForm(onClose);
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
      <Stack gap={3}>
        <Text tone="muted">
          We email them a link to choose a password and set up their sign-in code. Give them a role
          on their page once they’re added.
        </Text>
        <StaffFields draft={draft} onChange={set} errors={errors} testIDPrefix="invite" />
      </Stack>
    </Sheet>
  );
}
