import type { ReactNode } from "react";

import { Grid } from "@ampm/ui";

const ACROSS = 3;

export interface VendorCardsProps {
  /** How many there are: two at a desk share its width, and one has half of it. */
  readonly count: number;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The cards of those sent for one kind of work: three side by side at a desk, two on a tablet, and a list on a phone
 * (AVendors2, AmVendors2).
 *
 *   <VendorCards count={offers.length}>{offers.map(…)}</VendorCards>
 */
export function VendorCards({ count, children, testID }: VendorCardsProps) {
  const across = Math.max(2, Math.min(count, ACROSS));
  return (
    <Grid columns={{ base: 1, md: 2, lg: across }} gap={6} testID={testID}>
      {children}
    </Grid>
  );
}
