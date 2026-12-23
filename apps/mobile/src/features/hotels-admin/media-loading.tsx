import { Grid, Skeleton } from "@ampm/ui";

/** Three picture cards while a page of photos loads. */
export function MediaLoading() {
  return (
    <Grid columns={{ base: 1, md: 3 }} gap={4} testID="media-loading">
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
    </Grid>
  );
}
