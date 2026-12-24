import { useCreateVendorProposal, useUpdateVendorProposal } from "@ampm/api-client";
import type { VendorQuote, WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkPrice,
  draftFromTarget,
  PRICE_FIELD_ORDER,
  PRICE_LABELS,
  priceBody,
  priceChanges,
  type PriceDraft,
  type PriceErrors,
  type PriceField,
  type PriceTarget,
} from "./price-form";
import { useVendorPricePermissions } from "./use-vendor-price-permissions";

export interface PriceSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** A draft to change, or what a new version starts from; null while the sheet is closed. */
  readonly target: PriceTarget | null;
  readonly onClose: () => void;
}

export interface PriceForm extends Pick<BlockedSave<PriceField>, "fieldRef"> {
  readonly target: PriceTarget | null;
  /** The person says what it costs AMPM too. */
  readonly setsCost: boolean;
  readonly quotes: readonly VendorQuote[];
  readonly draft: PriceDraft;
  readonly patch: (next: Partial<PriceDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<PriceErrors>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** Begins a version, or saves what changed of the draft. */
function useSavePrice({ wedding, onClose }: PriceSheetProps, setsCost: boolean) {
  const create = useCreateVendorProposal(wedding.id);
  const change = useSheetChange(onClose);
  const saved = () => ({ title: "The price is saved", tone: "success" }) as const;
  const begin = (draft: PriceDraft, { option }: PriceTarget): void =>
    change(create, priceBody(draft, option.id, setsCost), saved);
  return { begin, change, saved, isPending: create.isPending };
}

/**
 * The state, the checks and the save of a version of a vendor's price: an edit sends only what it changed, and one
 * that changed nothing closes the sheet.
 *
 *   const form = usePriceForm({ wedding, target, onClose });
 */
export function usePriceForm(props: PriceSheetProps): PriceForm {
  const { wedding, onClose } = props;
  const isOpen = props.target !== null;
  const target = useLast(props.target);
  const { setsCost } = useVendorPricePermissions(wedding);
  const { begin, change, saved, ...creating } = useSavePrice(props, setsCost);
  const update = useUpdateVendorProposal(wedding.id, target?.version?.id ?? "");
  const sheet = useSheetDraft(isOpen, target, draftFromTarget);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const { blocked, fieldRef } = useBlockedSave(PRICE_LABELS, PRICE_FIELD_ORDER);
  const isPending = creating.isPending || update.isPending;
  const submit = (): void => {
    if (!isOpen || !target || isPending) return;
    const errors = checkPrice(draft, new Date());
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    if (target.isNew) return begin(draft, target);
    const body = priceChanges(draft, target, setsCost);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, saved);
  };
  return {
    target,
    setsCost,
    quotes: target?.quotes ?? [],
    draft,
    patch,
    errors: showErrors ? checkPrice(draft, new Date()) : {},
    fieldRef,
    isPending,
    submit,
  };
}
