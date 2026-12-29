import { useEffect, useState } from "react";

import { useMe, useUpdateStaffUser } from "@ampm/api-client";
import type { StaffUserView } from "@ampm/core";
import { Button, Sheet, Stack, useToast } from "@ampm/ui";

import { CodeAgainField } from "@/components/code-field";
import { useCodeAgain } from "@/components/use-code-again";

import { ASKS_FOR_CODE } from "./asks-for-code";
import { StaffFields } from "./staff-fields";
import {
  emailHelp,
  hasNewEmail,
  hasStaffDraftErrors,
  staffDraftErrors,
  staffDraftOf,
  staffSaveErrorTitle,
  staffUpdateOf,
  type StaffDraft,
  type StaffDraftErrors,
} from "./staff-form";

const NO_ERRORS: StaffDraftErrors = { name: undefined, email: undefined };

/** What the toast says once saved: that the invite went again, when a new address had it sent. */
function savedTitle(user: StaffUserView, isNewEmail: boolean): string {
  return isNewEmail && user.status === "invited"
    ? `Saved, and invite sent to ${user.email}`
    : "Details saved";
}

/** The toast for how a save went. */
function useSaveToasts() {
  const toast = useToast();
  return {
    saved: (user: StaffUserView, isNewEmail: boolean): void =>
      void toast.show({ title: savedTitle(user, isNewEmail), tone: "success" }),
    failed: (error: unknown): void =>
      void toast.show({
        title: staffSaveErrorTitle(error, "We couldn’t save their details"),
        tone: "danger",
      }),
  };
}

/** The draft as the person is when the sheet opens, what is wrong with it, and saving what changed. */
function useEditForm(user: StaffUserView, open: boolean, onClose: () => void) {
  const toasts = useSaveToasts();
  const update = useUpdateStaffUser(user.id);
  const [draft, setDraft] = useState<StaffDraft>(() => staffDraftOf(user));
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDraft(staffDraftOf(user));
    setShowErrors(false);
    // The draft follows the person only when the sheet opens: a refresh behind it keeps what is typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const errors = staffDraftErrors(draft);
  // Whoever has the email has the invite or the reset link, so a new one takes the authenticator code (D-447).
  const again = useCodeAgain(ASKS_FOR_CODE && hasNewEmail(draft, user), open);
  const submit = (): void => {
    if (update.isPending) return;
    if (hasStaffDraftErrors(errors)) return setShowErrors(true);
    const body = staffUpdateOf(draft, user);
    if (body === null) return onClose();
    const code = again.take();
    if (!code) return;
    update.mutate(
      { ...body, ...code },
      {
        onSuccess: (saved) => {
          toasts.saved(saved, body.email !== undefined);
          onClose();
        },
        onError: (error) => {
          if (!again.refused(error)) toasts.failed(error);
        },
      },
    );
  };
  return {
    draft,
    set: (patch: Partial<StaffDraft>): void => setDraft((prev) => ({ ...prev, ...patch })),
    errors: showErrors ? errors : NO_ERRORS,
    ...{ submit, again, pending: update.isPending },
  };
}

export interface EditStaffSheetProps {
  readonly user: StaffUserView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Corrects a colleague's name, email or phone (Admin-People, D-267). The email is what they sign in with,
 * so the field says what changing it does before it is saved, and a new one asks for the code.
 *
 *   <EditStaffSheet user={user} open={open} onClose={close} />
 */
export function EditStaffSheet({ user, open, onClose }: EditStaffSheetProps) {
  const { draft, set, errors, pending, submit, again } = useEditForm(user, open, onClose);
  const isSelf = useMe().data?.principal.userId === user.id;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Edit their details"
      testID="edit-staff"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="edit-staff-submit">
          Save
        </Button>
      }
    >
      <Stack gap={3}>
        <StaffFields
          draft={draft}
          onChange={set}
          errors={errors}
          emailHelp={emailHelp(user.status, isSelf)}
          testIDPrefix="edit-staff"
        />
        <CodeAgainField again={again} />
      </Stack>
    </Sheet>
  );
}
