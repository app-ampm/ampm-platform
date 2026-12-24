import { useOfferVendors, useVendorCategories, useWeddingFunctions } from "@ampm/api-client";
import {
  VENDOR_OPTIONS_AT_ONCE,
  type VendorOptionItem,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { choicesOf, functionChoices, NONE } from "@/features/wedding-budget/budget-line-form";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { vendorsCount } from "./vendor-options.format";
import { daysNeeded, offeredAlready } from "./vendor-picks";

/** What the sheet is opened for: any kind of work, or the one whose card it is opened from. */
export interface AddVendorsTarget {
  readonly categoryId: string | null;
}

export interface AddVendorsSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** The wedding's vendors as they stand, so that none is offered for the same work twice. */
  readonly options: readonly VendorOptionItem[];
  /** Null while the sheet is closed. */
  readonly target: AddVendorsTarget | null;
  readonly onClose: () => void;
}

interface AddDraft {
  readonly categoryId: string | null;
  readonly functionId: string;
  readonly scopeText: string;
  readonly vendorIds: readonly string[];
}

const draftFrom = (target: AddVendorsTarget | null): AddDraft => ({
  categoryId: target?.categoryId ?? null,
  functionId: NONE,
  scopeText: "",
  vendorIds: [],
});

/** The kinds of work in use, and what a vendor can be for. */
function useChoices({ wedding, target }: AddVendorsSheetProps) {
  const isOpen = target !== null;
  const { canOpen } = useFunctionPermissions(wedding);
  const categories = useVendorCategories({ enabled: isOpen }).data?.items ?? [];
  const functions = useWeddingFunctions(wedding.id, { enabled: isOpen && canOpen }).data?.items;
  const goingAhead = (functions ?? []).filter(({ status }) => status !== "cancelled");
  return {
    goingAhead,
    categories: choicesOf(
      categories.filter(({ isActive }) => isActive),
      null,
    ),
    functions: functionChoices(goingAhead, null),
  };
}

/** Which vendors are ticked, as many as one request takes. */
function useTicking(draft: AddDraft, patch: (next: Partial<AddDraft>) => void) {
  const toast = useToast();
  return (vendorId: string, isOn: boolean): void => {
    const others = draft.vendorIds.filter((id) => id !== vendorId);
    if (isOn && others.length >= VENDOR_OPTIONS_AT_ONCE) {
      toast.show({ title: `Add ${VENDOR_OPTIONS_AT_ONCE} at once, then the rest`, tone: "info" });
      return;
    }
    patch({ vendorIds: isOn ? [...others, vendorId] : others });
  };
}

/**
 * The state and the save of the sheet that offers vendors to a wedding: what they do, what for, their words for the
 * family, and who. The choice starts again with another kind of work.
 *
 *   const form = useAddVendors({ wedding, options, target, onClose });
 */
export function useAddVendors(props: AddVendorsSheetProps) {
  const { wedding, options, target, onClose } = props;
  const { draft, patch } = useSheetDraft(target !== null, target, draftFrom);
  const { goingAhead, categories, functions } = useChoices(props);
  const offer = useOfferVendors(wedding.id);
  const change = useSheetChange(onClose);
  const functionId = draft.functionId === NONE ? null : draft.functionId;
  const work = draft.categoryId ? { categoryId: draft.categoryId, functionId } : null;
  const offered = work ? offeredAlready(options, work) : new Set<string>();
  // One ticked for the whole wedding may be offered already for the function chosen after it.
  const vendorIds = draft.vendorIds.filter((id) => !offered.has(id));
  const submit = (): void => {
    if (offer.isPending || !work || vendorIds.length === 0) return;
    const scopeText = textOrNull(withoutNul(draft.scopeText));
    change(offer, { ...work, scopeText, vendorIds }, ({ items }) => ({
      title: `${vendorsCount(items.length)} added. The family doesn’t see them yet`,
      tone: "success",
    }));
  };
  return {
    draft,
    patch,
    tick: useTicking(draft, patch),
    categories,
    functions,
    work,
    offered,
    vendorIds,
    days: daysNeeded(wedding, goingAhead.find(({ id }) => id === functionId)?.functionDate),
    isPending: offer.isPending,
    submit,
  };
}

export type AddVendorsForm = ReturnType<typeof useAddVendors>;
