import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";

import { NotePanel } from "@/components/note-panel";

import { useVendorPricePermissions } from "./use-vendor-price-permissions";
import { useWeddingPrices } from "./use-wedding-prices";

export interface PriceNoteProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
}

/** That a price the family has is never written over (AOfferEdit, AC-09.2), for who writes one here. */
export function PriceNote({ wedding, option }: PriceNoteProps) {
  const { rightsOn } = useVendorPricePermissions(wedding);
  const { readsPrices, versionsOf } = useWeddingPrices(wedding);
  const { canWrite, canEdit } = rightsOn(option, versionsOf(option.id));
  if (!readsPrices || (!canWrite && !canEdit)) return null;
  return (
    <NotePanel
      icon="lock"
      title="Once it’s sent"
      text="That version can’t change. A new price means a new version."
      testID="price-note"
    />
  );
}
