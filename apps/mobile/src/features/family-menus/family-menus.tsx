import { Grid, Skeleton, Stack } from "@ampm/ui";

import { NothingShared } from "@/features/own-weddings/nothing-shared";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";

import { FamilyMenuCard } from "./family-menu-card";
import { useShownMenus } from "./use-shown-menus";

/** While the menus are read, on the list and on one's own page. */
export function MenusLoading() {
  return (
    <Stack
      gap={4.5}
      testID="menus-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your menus"
    >
      <Skeleton className="h-48 w-full rounded-md" />
      <Skeleton className="h-48 w-full rounded-md" />
    </Stack>
  );
}

/**
 * What is served at the functions of the family's wedding (CP-34, D-380): a card for each menu they were shown, those
 * that wait for them first.
 *
 *   <FamilyMenus projectId={wedding.id} />
 */
export function FamilyMenus({ projectId }: { readonly projectId: string }) {
  const { items, error, refetch } = useShownMenus(projectId);
  if (!items) return error ? <OwnWeddingError error={error} onRetry={refetch} /> : <MenusLoading />;
  if (items.length === 0)
    return (
      <NothingShared
        projectId={projectId}
        what="menus"
        icon="utensils"
        title="Your menus show here once we share the first"
        description="You read every dish of each function, say what to change, and say yes."
        testID="family-menus-empty"
      />
    );
  return (
    <Grid columns={{ base: 1, md: 2, xl: 3 }} gap={6} testID="family-menus">
      {items.map((menu) => (
        <FamilyMenuCard key={menu.id} projectId={projectId} menu={menu} />
      ))}
    </Grid>
  );
}
