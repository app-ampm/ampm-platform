import { useState } from "react";

import {
  useCreateWedding,
  useMe,
  useUpdateWedding,
  useWeddingAccountSetup,
  useWeddingLeads,
} from "@ampm/api-client";
import {
  isAppError,
  type WeddingAccountSetup,
  type WeddingLeadOptionList,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

import { blockedSaveToastFor } from "@/features/hotels-admin/hotel-form-fields";
import { useFieldFocus, type FieldFocus } from "@/features/hotels-admin/use-field-focus";

import { useWeddingPermissions } from "./use-wedding-permissions";
import {
  checkDraft,
  clientDates,
  createBody,
  draftFromWedding,
  isDraftChanged,
  updateBody,
  withClient,
  type NamedRecord,
  type WeddingDraft,
} from "./wedding-form";
import {
  firstFault,
  placeRefusals,
  weddingFieldLabel,
  withoutEdited,
  type WeddingField,
  type WeddingFieldErrors,
} from "./wedding-form.errors";

/** What each card of the form takes. */
export interface WeddingFieldsProps {
  readonly draft: WeddingDraft;
  readonly patch: (next: Partial<WeddingDraft>) => void;
  readonly errors: WeddingFieldErrors;
  readonly fieldRef: FieldFocus<WeddingField>["fieldRef"];
}

type SetupQuery = ReturnType<typeof useWeddingAccountSetup>;

export interface WeddingForm {
  readonly fields: WeddingFieldsProps;
  readonly onClient: (client: NamedRecord | null) => void;
  /** The chosen client's dates and records, for a new wedding. */
  readonly setup: SetupQuery;
  readonly leads: ReturnType<typeof useWeddingLeads>;
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  /** Checks and saves; `onSaved` runs with the wedding's id, at once when nothing changed. */
  readonly save: (onSaved: (projectId: string) => void) => void;
}

/** The draft, and the client's rough dates put into a form with none as soon as they are read. */
function useWeddingDraft(opened: WeddingDraft, setup: WeddingAccountSetup | undefined) {
  const [draft, setDraft] = useState(opened);
  const [datedFor, setDatedFor] = useState<string | null>(null);
  if (setup && setup.account.id === draft.client?.id && setup.account.id !== datedFor) {
    setDatedFor(setup.account.id);
    setDraft({ ...draft, ...clientDates(draft, setup, new Date()) });
  }
  return {
    draft,
    change: (next: Partial<WeddingDraft>) => setDraft((prev) => ({ ...prev, ...next })),
    forgetDates: () => setDatedFor(null),
  };
}

/** The draft with a lead: someone who sees only their own weddings most likely runs the one they make. */
function useWithLead(draft: WeddingDraft, leads: WeddingLeadOptionList | undefined): WeddingDraft {
  const { reachesAll } = useWeddingPermissions();
  const myId = useMe().data?.principal.userId;
  if (draft.leadId || reachesAll || !leads?.items.some(({ id }) => id === myId)) return draft;
  return { ...draft, leadId: myId ?? null };
}

function failedToast(error: unknown): ToastOptions {
  return {
    title: isAppError(error) ? error.message : "Could not save the wedding",
    tone: "danger",
  };
}

/** The errors on show, each under its field; showing some names the first in a toast and focuses it. */
function useFormErrors() {
  const toast = useToast();
  const [errors, setErrors] = useState<WeddingFieldErrors>({});
  const focus = useFieldFocus<WeddingField>();
  return {
    errors,
    fieldRef: focus.fieldRef,
    clearEdited: (edited: Partial<WeddingDraft>): void =>
      setErrors((prev) => withoutEdited(prev, edited)),
    /** Shows them, and says whether there was any. */
    show: (found: WeddingFieldErrors): boolean => {
      const first = firstFault(found);
      setErrors(found);
      if (!first) return false;
      toast.show(blockedSaveToastFor(weddingFieldLabel(first), found[first] ?? ""));
      focus.focusField(first);
      return true;
    },
  };
}

interface SaveParts {
  readonly wedding: WeddingProjectStaffView | null;
  readonly opened: WeddingDraft;
  readonly draft: WeddingDraft;
  readonly setup: WeddingAccountSetup | undefined;
  /** Puts errors under their fields; false when there was none to show. */
  readonly showErrors: (found: WeddingFieldErrors) => boolean;
}

/**
 * Checks the draft and sends it. A refusal names the fields it is about, so it is shown under them; any
 * other failure is a toast alone, and the form keeps what was typed.
 */
function useSaveWedding({ wedding, opened, draft, setup, showErrors }: SaveParts) {
  const toast = useToast();
  const create = useCreateWedding();
  const update = useUpdateWedding(wedding?.id ?? "");
  const onError = (error: unknown): void => {
    const isRefusal = isAppError(error) && error.code === "validation_failed";
    if (isRefusal && showErrors(placeRefusals(error.details ?? []))) return;
    toast.show(failedToast(error));
  };
  const isSaving = create.isPending || update.isPending;
  const save = (onSaved: (projectId: string) => void): void => {
    if (isSaving || showErrors(checkDraft(draft, wedding === null, new Date()))) return;
    const done = (projectId: string): void => {
      toast.show({ title: wedding ? "Wedding saved" : "Wedding made", tone: "success" });
      onSaved(projectId);
    };
    if (wedding) {
      const body = updateBody(draft, opened);
      if (Object.keys(body).length === 0) return onSaved(wedding.id);
      return update.mutate(body, { onSuccess: () => done(wedding.id), onError });
    }
    const body = createBody(draft, setup);
    if (body) create.mutate(body, { onSuccess: ({ projectId }) => done(projectId), onError });
  };
  return { isSaving, save };
}

/**
 * The wedding form's state, checks and save (TW-31): `null` makes a new wedding, which takes the client's
 * name, their rough dates and their records with it unless told otherwise; a wedding edits it, sending
 * only what changed. An error is under its field, named in a toast, and has the focus.
 *
 *   const form = useWeddingForm(null);
 *   form.save((projectId) => router.replace(weddingHref(projectId)));
 */
export function useWeddingForm(wedding: WeddingProjectStaffView | null): WeddingForm {
  const [opened] = useState(() => draftFromWedding(wedding));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const setup = useWeddingAccountSetup(chosenId);
  const leads = useWeddingLeads();
  const { draft: typed, change, forgetDates } = useWeddingDraft(opened, setup.data);
  const draft = useWithLead(typed, leads.data);
  const { errors, fieldRef, clearEdited, show } = useFormErrors();
  const { isSaving, save } = useSaveWedding({
    wedding,
    opened,
    draft,
    setup: setup.data,
    showErrors: show,
  });
  const patch = (next: Partial<WeddingDraft>): void => {
    change(next);
    clearEdited(next);
  };
  return {
    fields: { draft, patch, errors, fieldRef },
    onClient: (client) => {
      patch(withClient(typed, client, setup.data));
      forgetDates();
      setChosenId(client?.id ?? null);
    },
    setup,
    leads,
    isChanged: isDraftChanged(typed, opened),
    isSaving,
    save,
  };
}
