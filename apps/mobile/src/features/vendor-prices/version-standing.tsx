import type { VendorOptionItem, VendorProposalItem } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { versionStanding } from "./vendor-prices.format";

export interface VersionStandingProps {
  /** The vendor's own, the newest first. */
  readonly versions: readonly VendorProposalItem[];
  readonly option: VendorOptionItem;
}

/** Where the newest version stands with the family, and what they said of it in their own words. */
export function VersionStanding({ versions, option }: VersionStandingProps) {
  const [newest] = versions;
  if (!newest) return null;
  const comment = newest.answer?.comment;
  return (
    <Stack gap={1.5}>
      <Text testID="price-standing">{versionStanding(versions, option, new Date())}</Text>
      {comment ? <Text tone="primary">{`“${comment}”`}</Text> : null}
    </Stack>
  );
}
