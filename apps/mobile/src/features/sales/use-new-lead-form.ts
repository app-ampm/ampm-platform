import { useState } from "react";
import { useRouter } from "expo-router";

import { useCreateLead } from "@ampm/api-client";
import { failureWords } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";

import { useMyUserId } from "./lead-pickers";
import {
  buildNewLead,
  emptyNewLeadDraft,
  NEW_LEAD_LABELS,
  NEW_LEAD_ORDER,
  type NewLeadErrors,
  type NewLeadField,
} from "./new-lead.form";

const NO_ERRORS: Readonly<Record<NewLeadField, string | undefined>> = {
  name: undefined,
  source: undefined,
  phone: undefined,
  email: undefined,
  wedding: undefined,
  guestEstimate: undefined,
};

/**
 * The New lead form's state (TW-10, D-234): the draft, empty at each opening; the field messages after a try that was
 * blocked, which goes to the first field to put right; and submit, which creates the lead and opens it.
 *
 *   const form = useNewLeadForm(open, onClose);
 */
export function useNewLeadForm(open: boolean, onClose: () => void) {
  const router = useRouter();
  const toast = useToast();
  const create = useCreateLead();
  const myUserId = useMyUserId();
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(open, null, emptyNewLeadDraft);
  const [errors, setErrors] = useState<NewLeadErrors>({});
  const { blocked, fieldRef } = useBlockedSave(NEW_LEAD_LABELS, NEW_LEAD_ORDER);
  const submit = (): void => {
    if (create.isPending) return;
    const built = buildNewLead(draft, myUserId);
    setShowErrors(!built.ok);
    if (!built.ok) {
      setErrors(built.errors);
      blocked({ ...NO_ERRORS, ...built.errors });
      return;
    }
    create.mutate(built.body, {
      onSuccess: (lead) => {
        toast.show({ title: "Lead added", tone: "success" });
        onClose();
        router.push({ pathname: "/leads/[id]", params: { id: lead.id } });
      },
      onError: (error) =>
        toast.show({
          title: failureWords(error, "Could not add the lead"),
          tone: "danger",
        }),
    });
  };
  return {
    draft,
    errors: showErrors ? errors : {},
    patch,
    fieldRef,
    submit,
    pending: create.isPending,
  };
}

export type NewLeadForm = ReturnType<typeof useNewLeadForm>;
