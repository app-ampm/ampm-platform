import { useAddVendorQuote, useUpdateVendorQuote } from "@ampm/api-client";
import { indiaDay, type VendorOptionItem } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkQuote,
  draftFromQuote,
  QUOTE_FIELD_ORDER,
  QUOTE_LABELS,
  quoteBody,
  quoteChanges,
  type QuoteDraft,
  type QuoteErrors,
  type QuoteField,
  type QuoteTarget,
} from "./quote-form";

export interface QuoteSheetProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  /** Null while the sheet is closed. */
  readonly target: QuoteTarget | null;
  readonly onClose: () => void;
}

export interface QuoteForm extends Pick<BlockedSave<QuoteField>, "fieldRef"> {
  readonly isNew: boolean;
  readonly draft: QuoteDraft;
  readonly patch: (next: Partial<QuoteDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<QuoteErrors>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** Writes a quote down, or saves what changed of one; an edit that changed nothing closes the sheet. */
function useSaveQuote({ projectId, option, onClose }: QuoteSheetProps, target: QuoteTarget) {
  const add = useAddVendorQuote(projectId);
  const update = useUpdateVendorQuote(projectId, target === "new" ? "" : target.id);
  const change = useSheetChange(onClose);
  const save = (draft: QuoteDraft): void => {
    if (target === "new") {
      const body = { optionId: option.id, ...quoteBody(draft) };
      return change(add, body, () => ({ title: "The quote is written down", tone: "success" }));
    }
    const body = quoteChanges(draft, target);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: "The quote is saved", tone: "success" }));
  };
  return { save, isPending: add.isPending || update.isPending };
}

/**
 * The state, the checks and the save of a vendor's quote.
 *
 *   const form = useQuoteForm({ projectId, option, target, onClose });
 */
export function useQuoteForm(props: QuoteSheetProps): QuoteForm {
  const isOpen = props.target !== null;
  const target = useLast(props.target) ?? "new";
  const { save, isPending } = useSaveQuote(props, target);
  const sheet = useSheetDraft(isOpen, target, draftFromQuote);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const { blocked, fieldRef } = useBlockedSave(QUOTE_LABELS, QUOTE_FIELD_ORDER);
  const check = () => checkQuote(draft, indiaDay(new Date()));
  const submit = (): void => {
    if (!isOpen || isPending) return;
    const errors = check();
    setShowErrors(hasErrors(errors));
    if (!blocked(errors)) save(draft);
  };
  return {
    isNew: target === "new",
    draft,
    patch,
    errors: showErrors ? check() : {},
    fieldRef,
    isPending,
    submit,
  };
}
