import { useCreateInvitation, useDesigns, useUpdateInvitation } from "@ampm/api-client";
import type { InvitationDetail, WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkInvitation,
  designChoices,
  draftFromInvitation,
  INVITATION_FIELD_LABELS,
  INVITATION_FIELD_ORDER,
  invitationBody,
  invitationChanges,
  type InvitationDraft,
} from "./invitation-form";

export interface InvitationFormTarget {
  readonly wedding: WeddingProjectStaffView;
  /** The invitation being changed; null adds one. */
  readonly invitation: InvitationDetail | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with an invitation just added, to go on with it. */
  readonly onAdded?: ((invitationId: string) => void) | undefined;
}

/** Adds the invitation, or saves what changed of it; nothing changed closes the sheet. */
function useSave({ wedding, invitation, onClose, onAdded }: InvitationFormTarget) {
  const create = useCreateInvitation(wedding.id);
  const of = { projectId: wedding.id, invitationId: invitation?.id ?? "" };
  const update = useUpdateInvitation(of);
  const change = useSheetChange(onClose);
  const save = (draft: InvitationDraft): void => {
    const title = draft.title.trim();
    if (!invitation) {
      return change(create, invitationBody(draft), ({ id }) => {
        onAdded?.(id);
        return { title: `${title} is on this wedding`, tone: "success" };
      });
    }
    const body = invitationChanges(draft, invitation);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: `${title} is saved`, tone: "success" }));
  };
  return { save, isPending: create.isPending || update.isPending };
}

/**
 * The state, the checks and the save of an invitation's sheet: an edit sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useInvitationForm({ wedding, invitation: null, isOpen, onClose });
 */
export function useInvitationForm(target: InvitationFormTarget) {
  const { wedding, isOpen } = target;
  const invitation = useAtOpening(isOpen, target.invitation);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    isOpen,
    invitation,
    draftFromInvitation,
  );
  const { canOpen: readsDesigns } = useDesignPermissions(wedding);
  const designs = useDesigns(wedding.id, { enabled: isOpen && readsDesigns }).data?.items ?? [];
  const { save, isPending } = useSave({ ...target, invitation });
  const checks = useBlockedSave(INVITATION_FIELD_LABELS, INVITATION_FIELD_ORDER);
  const errors = checkInvitation(draft);
  const submit = (): void => {
    if (isPending) return;
    setShowErrors(hasErrors(errors));
    if (!checks.blocked(errors)) save(draft);
  };
  return {
    draft,
    patch,
    designs: designChoices(designs, invitation?.design ?? null),
    errors: showErrors ? errors : { title: undefined, channels: undefined },
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type InvitationForm = ReturnType<typeof useInvitationForm>;
