import { Skeleton, Stack } from "@ampm/ui";

import { VendorCards } from "./vendor-cards";

/** While the vendors and their prices are read. */
export function VendorsLoading() {
  return (
    <Stack gap={6} testID="vendors-loading" accessible accessibilityLabel="Loading your vendors">
      <Skeleton className="h-12 w-64 rounded-full" />
      <VendorCards count={3}>
        <Skeleton className="h-96 w-full rounded-md" />
        <Skeleton className="h-96 w-full rounded-md" />
        <Skeleton className="h-96 w-full rounded-md" />
      </VendorCards>
    </Stack>
  );
}
