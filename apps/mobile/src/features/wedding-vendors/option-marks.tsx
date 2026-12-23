import type { VendorOptionItem } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import { daysChip, optionChip } from "./vendor-options.format";

export interface OptionMarksProps {
  readonly option: VendorOptionItem;
  readonly size?: "sm" | "md" | undefined;
}

/** Where a vendor stands with the family, and what to know first about its days, side by side. */
export function OptionMarks({ option, size = "md" }: OptionMarksProps) {
  const days = daysChip(option);
  return (
    <>
      <StatusChip {...optionChip(option)} size={size} testID="option-status" />
      {days ? <StatusChip label={days} tone="warning" size={size} testID="option-days" /> : null}
    </>
  );
}
