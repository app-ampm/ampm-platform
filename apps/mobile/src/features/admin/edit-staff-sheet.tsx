import { useEffect, useState } from "react";

import { useMe, useUpdateStaffUser } from "@ampm/api-client";
import type { StaffUserView } from "@ampm/core";
import { Button, Sheet, useToast } from "@ampm/ui";

import { StaffFields } from "./staff-fields";
import {
  emailHelp,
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
function savedTitle(user: StaffUserView, hasNewEmail: boolean): string {
  return hasNewEmail && user.status === "invited"
    ? `Saved, and invite sent to ${user.email}`
    : "Details saved";
}

/** The draft as the person is when the sheet opens, what is wrong with it, and saving what changed. */
function useEditForm(user: StaffUserView, open: boolean, onClose: () => void) {
  const toast = useToast();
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
  const submit = (): void => {
    if (update.isPending) return;
    if (hasStaffDraftErrors(errors)) return setShowErrors(true);
    const body = staffUpdateOf(draft, user);
    if (body === null) return onClose();
    update.mutate(body, {
      onSuccess: (saved) => {
        toast.show({ title: savedTitle(saved, body.email !== undefined), tone: "success" });
        onClose();
      },
      onError: (error) =>
        toast.show({
          title: staffSaveErrorTitle(error, "We couldn’t save their details"),
          tone: "danger",
        }),
    });
  };
  return {
    draft,
    set: (patch: Partial<StaffDraft>): void => setDraft((prev) => ({ ...prev, ...patch })),
    errors: showErrors ? errors : NO_ERRORS,
    pending: update.isPending,
    submit,
  };
}

export interface EditStaffSheetProps {
  readonly user: StaffUserView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Corrects a colleague's name, email or phone (Admin-People, D-267). The email is what they sign in with,
 * so the field says what changing it does before it is saved.
 *
 *   <EditStaffSheet user={user} open={open} onClose={close} />
 */
export function EditStaffSheet({ user, open, onClose }: EditStaffSheetProps) {
  const { draft, set, errors, pending, submit } = useEditForm(user, open, onClose);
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
      <StaffFields
        draft={draft}
        onChange={set}
        errors={errors}
        emailHelp={emailHelp(user.status, isSelf)}
        testIDPrefix="edit-staff"
      />
    </Sheet>
  );
}
