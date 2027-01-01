import { Grid, Skeleton } from "@ampm/ui";

/** Three pictures while a page of photos loads. */
export function MediaLoading() {
  return (
    <Grid columns={{ base: 1, md: 3 }} gap={6} testID="media-loading">
      <Skeleton className="h-56 w-full rounded-md" />
      <Skeleton className="h-56 w-full rounded-md" />
      <Skeleton className="h-56 w-full rounded-md" />
    </Grid>
  );
}
