import { useCreateVendorCategory, useUpdateVendorCategory } from "@ampm/api-client";
import type { VendorCategoryView } from "@ampm/core";

import { ChoiceSheet, type ChoiceTarget } from "@/features/admin/choice-sheet";

import { vendorCountWords } from "./vendors.format";

/** A category to change, or "new" to add one. */
export type CategoryTarget = ChoiceTarget<VendorCategoryView>;

export interface VendorCategorySheetProps {
  /** Null while the sheet is closed. */
  readonly target: CategoryTarget | null;
  /** How many vendors have it: they get a new name with it. */
  readonly vendorCount: number;
  readonly onClose: () => void;
}

const NAME_HELP = "e.g. Hair and make-up";

/** Who gets the new name with it. */
const renameHelp = (has: number): string =>
  has === 0
    ? NAME_HELP
    : `${vendorCountWords(has)} with the old name ${has === 1 ? "gets" : "get"} the new one`;

/**
 * Add something vendors do, or rename it or stop offering it (TW-93, D-328). The vendors that have it keep it, under
 * its new name.
 *
 *   <VendorCategorySheet target="new" vendorCount={0} onClose={close} />
 */
export function VendorCategorySheet({ target, vendorCount, onClose }: VendorCategorySheetProps) {
  return (
    <ChoiceSheet
      target={target}
      onClose={onClose}
      create={useCreateVendorCategory()}
      update={useUpdateVendorCategory()}
      newTitle="Something vendors do"
      nameHelp={renameHelp(vendorCount)}
      offHelp="Turned off, nobody can pick it for a vendor. Those that have it keep it."
      testID="vendor-category"
    />
  );
}
