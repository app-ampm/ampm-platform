import { useEffect, useState } from "react";

import { useCreatePlan, useUpdatePlan } from "@ampm/api-client";
import { failureWords, isAppError, type PlanAdminView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import {
  planDraftErrors,
  planDraftOf,
  toPlanCreate,
  toPlanUpdate,
  type PlanDraft,
  type PlanDraftErrors,
} from "./plan-admin.form";

/** What the sheet is editing: a new plan, or an existing one. Null while the sheet is closed. */
export type PlanFormTarget =
  { readonly kind: "new" } | { readonly kind: "edit"; readonly plan: PlanAdminView };

export interface PlanForm {
  readonly draft: PlanDraft;
  readonly update: <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => void;
  readonly errors: PlanDraftErrors;
  readonly canSubmit: boolean;
  readonly isSubmitting: boolean;
  /** The API's own message when it refused the plan (a key already taken), shown above the button. */
  readonly errorText: string | undefined;
  readonly submit: () => void;
}

/** The plan sheet's state and its two mutations (TW-92, D-219): create a draft, or edit a plan. */
export function usePlanForm(target: PlanFormTarget | null, onSaved: () => void): PlanForm {
  const toast = useToast();
  const create = useCreatePlan();
  const edit = useUpdatePlan();
  const [draft, setDraft] = useState<PlanDraft>(() => planDraftOf(null));
  useEffect(() => {
    if (target) setDraft(planDraftOf(target.kind === "edit" ? target.plan : null));
    create.reset();
    edit.reset();
    // Re-seed only when the sheet opens on another target; the mutations are stable objects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  const isNew = target?.kind !== "edit";
  const request = isNew ? toPlanCreate(draft) : toPlanUpdate(draft);
  const done = (title: string) => () => {
    toast.show({ title, tone: "success" });
    onSaved();
  };
  const submit = (): void => {
    if (!target || create.isPending || edit.isPending) return;
    if (target.kind === "edit") {
      const body = toPlanUpdate(draft);
      if (body) edit.mutate({ id: target.plan.id, body }, { onSuccess: done("Plan saved") });
      return;
    }
    const body = toPlanCreate(draft);
    if (body) create.mutate(body, { onSuccess: done("Plan saved as a draft") });
  };
  const failure = [create.error, edit.error].find((error) => isAppError(error));
  return {
    draft,
    update: (key, value) => setDraft((current) => ({ ...current, [key]: value })),
    errors: planDraftErrors(draft),
    canSubmit: request !== null,
    isSubmitting: create.isPending || edit.isPending,
    errorText: failure ? failureWords(failure, "We couldn’t save the plan. Try again.") : undefined,
    submit,
  };
}
