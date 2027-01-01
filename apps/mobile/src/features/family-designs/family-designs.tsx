import { useState } from "react";

import { useClientDesigns } from "@ampm/api-client";
import type { ClientDesignItem } from "@ampm/core";
import { Grid, Skeleton, Stack } from "@ampm/ui";

import { NothingShared } from "@/features/own-weddings/nothing-shared";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";
import { ChoiceChips } from "@/features/shown-versions/choice-chips";

import { FamilyDesignCard } from "./family-design-card";
import { designGroups, designsOf, EVERY_FUNCTION } from "./family-designs.format";

const COLUMNS = { base: 1, md: 2, lg: 3 } as const;

/** While the designs are read, on the list and on a design's own page. */
export function DesignsLoading() {
  return (
    <Stack testID="designs-loading" accessible accessibilityLabel="Loading your designs">
      <Grid columns={COLUMNS} gap={8}>
        <Skeleton className="h-52 w-full rounded-md lg:h-72" />
        <Skeleton className="h-52 w-full rounded-md lg:h-72" />
        <Skeleton className="h-52 w-full rounded-md lg:h-72" />
      </Grid>
    </Stack>
  );
}

interface AllDesignsProps {
  readonly projectId: string;
  readonly designs: readonly ClientDesignItem[];
}

/** All of them, or those for one function once there are many. */
function AllDesigns({ projectId, designs }: AllDesignsProps) {
  const [chosen, setChosen] = useState<string>(EVERY_FUNCTION);
  const groups = designGroups(designs);
  // A design that was the last of its function takes the choice with it.
  const group = groups.some(({ value }) => value === chosen) ? chosen : EVERY_FUNCTION;
  return (
    <Stack gap={6}>
      {groups.length > 0 ? (
        <ChoiceChips
          label="Which function"
          options={groups}
          value={group}
          onChange={setChosen}
          isLine
          testID="design-functions"
        />
      ) : null}
      <Grid columns={COLUMNS} gap={8} testID="family-designs">
        {designsOf(designs, group).map((design) => (
          <FamilyDesignCard key={design.id} projectId={projectId} design={design} />
        ))}
      </Grid>
    </Stack>
  );
}

/**
 * What AMPM designs for the family (CP-28, ADesigns, D-337): a picture for each it was shown, those that wait for them
 * first, then the rest in the order of the wedding, each with its version and where that stands.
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
      <NothingShared
        projectId={projectId}
        what="designs"
        title="Your designs show here once we share the first"
        description="The stage, the mandap, the invitation: you see each as a picture, say what to change, and choose."
        testID="family-designs-empty"
      />
    );
  return <AllDesigns projectId={projectId} designs={items} />;
}
