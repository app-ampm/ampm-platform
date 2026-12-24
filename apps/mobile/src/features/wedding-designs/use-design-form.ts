import { useState } from "react";

import {
  useCreateDesign,
  useDesignPeople,
  useMe,
  useUpdateDesign,
  useWeddingFunctions,
} from "@ampm/api-client";
import { isAppError, type DesignDetail, type WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { choicesOf, functionChoices } from "@/features/wedding-budget/budget-line-form";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkDesign,
  DESIGN_FIELD_LABELS,
  DESIGN_FIELD_ORDER,
  designBody,
  designChanges,
  draftFromDesign,
  ownerRefusal,
  type DesignDraft,
} from "./design-form";

export interface DesignFormTarget {
  readonly wedding: WeddingProjectStaffView;
  /** The design being changed; null adds one. */
  readonly design: DesignDetail | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with a design just added, to go on with it. */
  readonly onAdded?: ((designId: string) => void) | undefined;
}

/** What it can be for, and who can work on it: the reader themself, until another is chosen. */
function useChoices({ wedding, design, isOpen }: DesignFormTarget) {
  const { canOpen } = useFunctionPermissions(wedding);
  const functions = useWeddingFunctions(wedding.id, { enabled: isOpen && canOpen }).data?.items;
  const goingAhead = (functions ?? []).filter(({ status }) => status !== "cancelled");
  const people = useDesignPeople(wedding.id, { enabled: isOpen });
  const items = people.data?.items ?? [];
  const readerId = useMe().data?.principal.userId ?? "";
  return {
    functions: functionChoices(goingAhead, design?.function),
    people: choicesOf(items, design?.owner),
    isReadingPeople: people.isPending && isOpen,
    peopleError: people.isError,
    likelyOwner: items.some(({ id }) => id === readerId) ? readerId : (items[0]?.id ?? ""),
  };
}

/** The server's word on who works on it, until another is chosen. */
function useOwnerRefusal() {
  const [refusal, setRefusal] = useState<string>();
  const show = (error: Error): boolean => {
    const said = isAppError(error) ? ownerRefusal(error.details ?? []) : undefined;
    setRefusal(said);
    return said !== undefined;
  };
  return { refusal, show, clear: () => setRefusal(undefined) };
}

interface SaveProps extends Omit<DesignFormTarget, "isOpen"> {
  /** Shows a refusal on its field; true when it has one. */
  readonly isShown: (error: Error) => boolean;
}

/** Adds the design, or saves what changed of it; nothing changed closes the sheet. */
function useSaveDesign({ wedding, design, onClose, onAdded, isShown }: SaveProps) {
  const create = useCreateDesign(wedding.id);
  const update = useUpdateDesign({ projectId: wedding.id, designId: design?.id ?? "" });
  const change = useSheetChange(onClose);
  const save = (draft: DesignDraft): void => {
    const title = draft.title.trim();
    if (!design) {
      const added = ({ id }: DesignDetail) => {
        onAdded?.(id);
        return { title: `${title} is on this wedding`, tone: "success" } as const;
      };
      return change(create, designBody(draft), added, isShown);
    }
    const body = designChanges(draft, design);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: `${title} is saved`, tone: "success" }), isShown);
  };
  return { save, isPending: create.isPending || update.isPending };
}

/**
 * The state, the checks and the save of a design's sheet: an edit sends only what it changed, and one that changed
 * nothing closes the sheet.
 *
 *   const form = useDesignForm({ wedding, design: null, isOpen, onClose });
 */
export function useDesignForm(target: DesignFormTarget) {
  const design = useAtOpening(target.isOpen, target.design);
  const sheet = useSheetDraft(target.isOpen, design, draftFromDesign);
  const choices = useChoices({ ...target, design });
  const owner = useOwnerRefusal();
  const { save, isPending } = useSaveDesign({ ...target, design, isShown: owner.show });
  const checks = useBlockedSave(DESIGN_FIELD_LABELS, DESIGN_FIELD_ORDER);
  const draft = { ...sheet.draft, ownerUserId: sheet.draft.ownerUserId || choices.likelyOwner };
  const errors = checkDesign(draft);
  const submit = (): void => {
    if (isPending) return;
    sheet.setShowErrors(hasErrors(errors));
    if (!checks.blocked(errors)) save(draft);
  };
  return {
    draft,
    patch: (next: Partial<DesignDraft>): void => {
      if (next.ownerUserId) owner.clear();
      sheet.patch(next);
    },
    choices,
    errors: {
      title: sheet.showErrors ? errors.title : undefined,
      ownerUserId: owner.refusal ?? (sheet.showErrors ? errors.ownerUserId : undefined),
    },
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type DesignForm = ReturnType<typeof useDesignForm>;
