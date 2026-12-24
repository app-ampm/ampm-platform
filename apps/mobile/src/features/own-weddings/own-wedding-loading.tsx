import { Skeleton, Stack } from "@ampm/ui";

/** The family's wedding page while it loads: its title, then its cards. */
export function OwnWeddingLoading() {
  return (
    <Stack
      gap={4}
      testID="own-wedding-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your wedding"
    >
      <Skeleton shape="text" className="w-56" />
      <Skeleton className="h-52 w-full rounded-xl md:rounded-3xl" />
      <Skeleton className="h-64 w-full rounded-xl md:rounded-3xl" />
    </Stack>
  );
}
