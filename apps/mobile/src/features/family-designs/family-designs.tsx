import { useClientDesigns } from "@ampm/api-client";
import { EmptyState, Grid, Skeleton, Stack } from "@ampm/ui";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { FamilyDesignCard } from "./family-design-card";

/** While the designs are read, on the list and on a design's own page. */
export function DesignsLoading() {
  return (
    <Stack gap={4.5} testID="designs-loading" accessible accessibilityLabel="Loading your designs">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-48 w-full rounded-3xl" />
    </Stack>
  );
}

/**
 * What AMPM designs for the family (CP-28, D-337): a card for each it was shown, those that wait for them first, then the
 * rest in the order of the wedding, each saying what it is and which function it is for.
 *
 *   <FamilyDesigns projectId={wedding.id} />
 */
export function FamilyDesigns({ projectId }: { readonly projectId: string }) {
  const designs = useClientDesigns(projectId);
  if (!designs.data)
    return designs.isError ? (
      <OwnWeddingError error={designs.error} onRetry={() => void designs.refetch()} />
    ) : (
      <DesignsLoading />
    );
  const { items } = designs.data;
  if (items.length === 0)
    return (
      <EmptyState
        title="Your designs show here once we share the first"
        description="The stage, the mandap, the invitation: you see each as a picture, say what to change, and choose."
        testID="family-designs-empty"
      />
    );
  return (
    <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5} testID="family-designs">
      {items.map((design) => (
        <FamilyDesignCard key={design.id} projectId={projectId} design={design} />
      ))}
    </Grid>
  );
}
