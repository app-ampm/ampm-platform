import { useWeddingVendors } from "@ampm/api-client";
import {
  canVendorInvoice,
  isVendorGoingAhead,
  type SupplierContract,
  type VendorOptionItem,
  type WeddingProjectStaffView,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import { whatFor } from "@/features/wedding-vendors/vendor-options.format";
import type { ReadChoices } from "@/features/weddings/use-hotel-choices";

import { SOMEONE_ELSE } from "./supplier-draft";

const MAY_BE_ON = { contract: isVendorGoingAhead, invoice: canVendorInvoice } as const;

const choiceOf = (option: VendorOptionItem, now: Date): SelectOption<string> => ({
  value: option.id,
  label: option.vendor.name,
  description: `${option.category.name}. ${whatFor(option, now)}`,
});

const ELSE: SelectOption<string> = {
  value: SOMEONE_ELSE,
  label: "Someone else",
  description: "By name, when they aren’t one of the wedding’s vendors",
};

export interface VendorChoicesAsk {
  readonly paper: keyof typeof MAY_BE_ON;
  /** Whether the form is open on a vendor, so there is something to read. */
  readonly enabled: boolean;
  /** Who the paper is with already: kept, though they are off the wedding since. */
  readonly own?: SupplierContract["supplier"] | undefined;
}

/**
 * The vendors a contract or an invoice of this wedding can be with, those its family chose, and then somebody else.
 * None at all when it has none, or its reader doesn't read them: the form asks for a name.
 *
 *   const { choices, isReading } = useVendorChoices(wedding, { paper: "contract", enabled: isOpen && party === "vendor" });
 */
export function useVendorChoices(
  wedding: WeddingProjectStaffView,
  { paper, enabled, own }: VendorChoicesAsk,
): ReadChoices {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const vendors = useWeddingVendors(wedding.id, { enabled: enabled && canOpen });
  const now = new Date();
  const known = (vendors.data?.items ?? [])
    .filter(({ status }) => MAY_BE_ON[paper](status))
    .map((option) => choiceOf(option, now));
  const ownId = own?.optionId ?? null;
  const isMissing = ownId !== null && !known.some(({ value }) => value === ownId);
  const choices =
    own && ownId !== null && isMissing ? [{ value: ownId, label: own.name }, ...known] : known;
  return {
    choices: choices.length > 0 ? [...choices, ELSE] : [],
    isReading: vendors.isLoading,
  };
}
