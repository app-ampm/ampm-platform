import { useMemo } from "react";

import {
  useAddVendorDeliverable,
  useUpdateVendorDeliverable,
  useWeddingFunctions,
} from "@ampm/api-client";
import type { VendorOptionItem } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { functionOptions } from "@/features/tasks/task-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkDeliverable,
  DELIVERABLE_FIELD_ORDER,
  DELIVERABLE_LABELS,
  deliverableBody,
  deliverableChanges,
  draftFromDeliverable,
  type DeliverableDraft,
  type DeliverableErrors,
  type DeliverableField,
  type DeliverableSource,
  type DeliverableTarget,
} from "./deliverable-form";

export interface DeliverableSheetProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  /** Null while the sheet is closed. */
  readonly target: DeliverableTarget | null;
  readonly onClose: () => void;
}

export interface DeliverableForm extends Pick<BlockedSave<DeliverableField>, "fieldRef"> {
  readonly isNew: boolean;
  readonly draft: DeliverableDraft;
  readonly patch: (next: Partial<DeliverableDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<DeliverableErrors>;
  /** That it is for no one function, then the wedding's functions. */
  readonly functions: readonly SelectOption<string>[];
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** The functions it can be for; its own stays though it was cancelled since. */
function useFunctionChoices(projectId: string, target: DeliverableTarget, isOpen: boolean) {
  const functions = useWeddingFunctions(projectId, { enabled: isOpen });
  const going = (functions.data?.items ?? []).filter(({ status }) => status !== "cancelled");
  return functionOptions(going, target === "new" ? null : target.function);
}

/** Adds it, or saves what changed of one; an edit that changed nothing closes the sheet. */
function useSaveDeliverable(
  { projectId, option, onClose }: DeliverableSheetProps,
  source: DeliverableSource,
) {
  const { target } = source;
  const id = target === "new" ? "" : target.id;
  const add = useAddVendorDeliverable(projectId, option.id);
  const update = useUpdateVendorDeliverable(projectId, option.id, id);
  const change = useSheetChange(onClose);
  const save = (draft: DeliverableDraft): void => {
    if (target === "new") {
      const body = deliverableBody(draft);
      return change(add, body, () => ({ title: `${body.title} is on the list`, tone: "success" }));
    }
    const body = deliverableChanges(draft, draftFromDeliverable(source));
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: "It’s saved", tone: "success" }));
  };
  return { save, isPending: add.isPending || update.isPending };
}

/**
 * The state, the checks and the save of one thing a vendor brings.
 *
 *   const form = useDeliverableForm({ projectId, option, target, onClose });
 */
export function useDeliverableForm(props: DeliverableSheetProps): DeliverableForm {
  const isOpen = props.target !== null;
  const target = useLast(props.target) ?? "new";
  const functionId = props.option.function?.id ?? null;
  const source = useMemo(() => ({ target, functionId }), [target, functionId]);
  const { save, isPending } = useSaveDeliverable(props, source);
  const sheet = useSheetDraft(isOpen, source, draftFromDeliverable);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const { blocked, fieldRef } = useBlockedSave(DELIVERABLE_LABELS, DELIVERABLE_FIELD_ORDER);
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = checkDeliverable(draft);
    setShowErrors(hasErrors(errors));
    if (!blocked(errors)) save(draft);
  };
  return {
    isNew: target === "new",
    draft,
    patch,
    errors: showErrors ? checkDeliverable(draft) : {},
    functions: useFunctionChoices(props.projectId, target, isOpen),
    fieldRef,
    isPending,
    submit,
  };
}
