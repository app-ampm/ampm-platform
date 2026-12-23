import { Skeleton, Stack } from "@ampm/ui";

/** While the vendors and their prices are read. */
export function VendorsLoading() {
  return (
    <Stack gap={4.5} testID="vendors-loading" accessible accessibilityLabel="Loading your vendors">
      <Skeleton className="h-48 w-full rounded-3xl" />
      <Skeleton className="h-48 w-full rounded-3xl" />
    </Stack>
  );
}
