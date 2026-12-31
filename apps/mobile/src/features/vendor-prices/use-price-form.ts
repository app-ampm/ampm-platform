import { useState } from "react";

import { useCreateVendorProposal, useUpdateVendorProposal } from "@ampm/api-client";
import type { VendorQuote, WeddingProjectStaffView } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, type BlockedSave } from "@/features/hotels-admin/use-sheet-form";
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

export interface PriceFormProps {
  readonly wedding: WeddingProjectStaffView;
  /** A draft to change, or what a new version starts from. */
  readonly target: PriceTarget;
  /** Once a new version is there, and the page shows it as the draft. */
  readonly onBegun: () => void;
}

export interface PriceForm extends Pick<BlockedSave<PriceField>, "fieldRef"> {
  /** The person says what it costs AMPM too. */
  readonly setsCost: boolean;
  readonly quotes: readonly VendorQuote[];
  readonly draft: PriceDraft;
  readonly patch: (next: Partial<PriceDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<PriceErrors>;
  /** Whether anything was typed that is not saved yet. */
  readonly isChanged: boolean;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/** What was typed, over what the version holds: what comes back from the server shows under it at once. */
function useTyped(target: PriceTarget) {
  const [typed, setTyped] = useState<Partial<PriceDraft>>({});
  return {
    draft: { ...draftFromTarget(target), ...typed },
    isTouched: Object.keys(typed).length > 0,
    patch: (next: Partial<PriceDraft>): void => setTyped((before) => ({ ...before, ...next })),
    forget: (): void => setTyped({}),
  };
}

/**
 * The state, the checks and the save of a version of a vendor's price, written on the vendor's page: a new one is begun
 * whole, and a draft is sent only what changed of it.
 *
 *   const form = usePriceForm({ wedding, target, onBegun });
 */
export function usePriceForm({ wedding, target, onBegun }: PriceFormProps): PriceForm {
  const { setsCost } = useVendorPricePermissions(wedding);
  const { draft, isTouched, patch, forget } = useTyped(target);
  const [showErrors, setShowErrors] = useState(false);
  const { blocked, fieldRef } = useBlockedSave(PRICE_LABELS, PRICE_FIELD_ORDER);
  const create = useCreateVendorProposal(wedding.id);
  const update = useUpdateVendorProposal(wedding.id, target.version?.id ?? "");
  const saved = () => ({ title: "The price is saved", tone: "success" }) as const;
  const begun = useSheetChange(onBegun);
  const changed = useSheetChange(forget);
  const isPending = create.isPending || update.isPending;
  const changes = target.isNew ? {} : priceChanges(draft, target, setsCost);
  const isChanged = target.isNew ? isTouched : Object.keys(changes).length > 0;
  const submit = (): void => {
    if (isPending) return;
    const errors = checkPrice(draft, new Date());
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    if (target.isNew) return begun(create, priceBody(draft, target.option.id, setsCost), saved);
    if (isChanged) changed(update, changes, saved);
  };
  return {
    setsCost,
    quotes: target.quotes,
    draft,
    patch,
    errors: showErrors ? checkPrice(draft, new Date()) : {},
    isChanged,
    fieldRef,
    isPending,
    submit,
  };
}
