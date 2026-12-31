import { Skeleton, Stack } from "@ampm/ui";

/** One part of the family's wedding while it loads: a heading, then what it holds. */
export function OwnWeddingLoading() {
  return (
    <Stack
      gap={5}
      testID="own-wedding-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your wedding"
    >
      <Skeleton shape="text" className="w-56" />
      <Skeleton className="h-52 w-full rounded-md" />
      <Skeleton className="h-64 w-full rounded-md" />
    </Stack>
  );
}
