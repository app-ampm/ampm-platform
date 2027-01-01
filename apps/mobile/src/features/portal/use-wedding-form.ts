import { useState } from "react";

import { useConfirmWedding } from "@ampm/api-client";
import { failureWords, isAppError, type WeddingDetailsView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import {
  draftOf,
  stillNeeded,
  toWeddingRequest,
  weddingErrors,
  type WeddingDraft,
  type WeddingErrors,
} from "./wedding-details.form";

export interface WeddingForm {
  readonly draft: WeddingDraft;
  readonly update: <K extends keyof WeddingDraft>(key: K, value: WeddingDraft[K]) => void;
  readonly errors: WeddingErrors;
  /** False until the couple, the place and how to reach them make a valid request. */
  readonly canSubmit: boolean;
  /** What is still to fill in, while the button waits for it. */
  readonly needed: string | null;
  /** Something here differs from what AMPM holds. */
  readonly isChanged: boolean;
  readonly isSubmitting: boolean;
  /** The API's own message when it refused the details (an AppError), shown above the button. */
  readonly errorText: string | undefined;
  readonly submit: (onSaved: () => void) => void;
}

/**
 * The "Your wedding" step's state and its one mutation (D-218): the draft starts from what AMPM
 * already holds; once saved, the caller moves on (the plans, or back where the client came from).
 */
export function useWeddingForm(view: WeddingDetailsView): WeddingForm {
  const toast = useToast();
  const confirm = useConfirmWedding();
  const held = draftOf(view);
  const [draft, setDraft] = useState<WeddingDraft>(held);
  const errors = weddingErrors(draft, held);
  const hasErrors = Boolean(errors.dateFrom ?? errors.dateTo);
  const request = hasErrors ? null : toWeddingRequest(draft);

  const submit = (onSaved: () => void): void => {
    if (!request || confirm.isPending) return;
    confirm.mutate(request, {
      onSuccess: () => {
        toast.show({ title: "Your wedding details are saved", tone: "success" });
        onSaved();
      },
    });
  };

  const failure = confirm.isError && isAppError(confirm.error) ? confirm.error : null;
  return {
    draft,
    update: (key, value) => setDraft((current) => ({ ...current, [key]: value })),
    errors,
    canSubmit: request !== null,
    needed: stillNeeded(draft),
    isChanged: JSON.stringify(draft) !== JSON.stringify(held),
    isSubmitting: confirm.isPending,
    errorText: failure ? failureWords(failure, "We couldn’t save it. Try again.") : undefined,
    submit,
  };
}
