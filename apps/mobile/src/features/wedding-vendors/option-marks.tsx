import type { VendorOptionItem } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import { daysChip, isGone, optionChip } from "./vendor-options.format";

export interface OptionMarksProps {
  readonly option: VendorOptionItem;
  readonly size?: "sm" | "md" | undefined;
}

/** Where a vendor stands with the family, that AMPM would choose it, and what to know first about its days. */
export function OptionMarks({ option, size = "md" }: OptionMarksProps) {
  const days = daysChip(option);
  return (
    <>
      <StatusChip {...optionChip(option)} size={size} testID="option-status" />
      {option.isPick && !isGone(option) ? (
        <StatusChip label="Our pick" tone="info" size={size} testID="option-pick" />
      ) : null}
      {days ? <StatusChip label={days} tone="warning" size={size} testID="option-days" /> : null}
    </>
  );
}
