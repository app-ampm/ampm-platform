import type { VendorOptionItem } from "@ampm/core";
import { Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { daysMark, isGone, optionChip } from "./vendor-options.format";

export interface OptionMarksProps {
  readonly option: VendorOptionItem;
}

/** Where a vendor stands with the family, and that they wait for a reply. */
export function OptionStanding({ option }: OptionMarksProps) {
  return (
    <>
      <StatusMark {...optionChip(option)} testID="option-status" />
      {option.isAwaitingReply ? (
        <StatusMark label="They wrote" tone="danger" testID="option-they-wrote" />
      ) : null}
    </>
  );
}

/** That AMPM would choose it, and what to know first about its days. */
export function OptionNotes({ option }: OptionMarksProps) {
  const days = daysMark(option);
  return (
    <>
      {option.isPick && !isGone(option) ? (
        <Text weight="semibold" tone="accent" className="text-sm" testID="option-pick">
          Our pick
        </Text>
      ) : null}
      {days ? <StatusMark {...days} testID="option-days" /> : null}
    </>
  );
}
