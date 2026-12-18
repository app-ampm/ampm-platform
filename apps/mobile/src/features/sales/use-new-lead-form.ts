import { useState } from "react";
import { useRouter } from "expo-router";

import { useCreateLead } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useMyUserId } from "./lead-pickers";
import {
  buildNewLead,
  emptyNewLeadDraft,
  type NewLeadDraft,
  type NewLeadErrors,
} from "./new-lead.form";

/**
 * The New lead form's state (TW-10, D-234): the draft, the field messages after a first try, and
 * submit, which creates the lead and opens it. Mount it only while the sheet is open, so each opening
 * starts empty.
 */
export function useNewLeadForm(onClose: () => void) {
  const router = useRouter();
  const toast = useToast();
  const create = useCreateLead();
  const myUserId = useMyUserId();
  const [draft, setDraft] = useState<NewLeadDraft>(emptyNewLeadDraft);
  const [errors, setErrors] = useState<NewLeadErrors>({});
  const patch = (next: Partial<NewLeadDraft>): void => setDraft((prev) => ({ ...prev, ...next }));
  const submit = (): void => {
    if (create.isPending) return;
    const built = buildNewLead(draft, myUserId);
    if (!built.ok) {
      setErrors(built.errors);
      return;
    }
    setErrors({});
    create.mutate(built.body, {
      onSuccess: (lead) => {
        toast.show({ title: "Lead added", tone: "success" });
        onClose();
        router.push({ pathname: "/leads/[id]", params: { id: lead.id } });
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Could not add the lead",
          tone: "danger",
        }),
    });
  };
  return { draft, errors, patch, submit, pending: create.isPending };
}

export type NewLeadForm = ReturnType<typeof useNewLeadForm>;
