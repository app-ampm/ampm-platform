import { useRouter } from "expo-router";
import { useState } from "react";

import { useDesigns, useMe } from "@ampm/api-client";
import type { DesignListItem, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Grid, SectionError, Skeleton, Stack } from "@ampm/ui";

import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PartHeading } from "@/features/shown-versions/part-heading";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { weddingDesignHref } from "@/features/weddings/weddings.format";

import { DesignCard } from "./design-card";
import { DesignSheet } from "./design-sheet";
import { designsStanding } from "./designs.format";
import { useDesignPermissions } from "./use-design-permissions";
import { WaitingDesign } from "./waiting-design";

const ADD = "Add a design";

export interface WeddingDesignsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface CardsProps {
  readonly projectId: string;
  readonly designs: readonly DesignListItem[];
}

const Cards = ({ projectId, designs }: CardsProps) => (
  <Grid columns={{ base: 1, md: 2, lg: 3, xl: 4 }} gap={3.5}>
    {designs.map((design) => (
      <DesignCard key={design.id} projectId={projectId} design={design} />
    ))}
  </Grid>
);

/** The one the family has had longest over the rest, and those put away under them. */
function DesignsBody({ projectId, designs }: CardsProps) {
  const inUse = designs.filter(({ status }) => status !== "archived");
  const away = designs.filter(({ status }) => status === "archived");
  const waiting = inUse.find(({ status }) => status === "review");
  const others = inUse.filter((design) => design !== waiting);
  return (
    <>
      {waiting ? <WaitingDesign projectId={projectId} design={waiting} /> : null}
      {others.length > 0 ? <Cards projectId={projectId} designs={others} /> : null}
      <PutAwayFold count={away.length}>
        <Cards projectId={projectId} designs={away} />
      </PutAwayFold>
    </>
  );
}

const NoDesigns = ({ onAdd }: { readonly onAdd: (() => void) | undefined }) => (
  <EmptyState
    icon="image"
    title="No designs yet"
    description={
      onAdd
        ? "Add the sangeet stage, the invitation, or a mood board. The family sees nothing until you share it."
        : "They show here once somebody adds one."
    }
    action={onAdd ? { label: ADD, variant: "primary", onPress: onAdd } : undefined}
    testID="designs-none"
  />
);

const DesignsLoading = () => (
  <Stack gap={4.5} testID="designs-loading">
    <Skeleton className="h-96 w-full rounded-3xl" />
    <Skeleton className="h-72 w-full rounded-3xl" />
  </Stack>
);

function OpenDesigns({ wedding }: WeddingDesignsProps) {
  const { canAdd } = useDesignPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const router = useRouter();
  const { data, isError, error, refetch } = useDesigns(wedding.id);
  if (!data) {
    if (!isError) return <DesignsLoading />;
    return <SectionError title="Designs" error={error} onRetry={() => void refetch()} />;
  }
  const { items } = data;
  const hasSome = items.length > 0;
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  return (
    <Stack gap={4.5} testID="wedding-designs">
      <PartHeading
        title="Designs"
        standing={hasSome ? designsStanding(items) : undefined}
        add={hasSome && onAdd ? { label: ADD, onPress: onAdd, testID: "design-add" } : undefined}
      />
      {canAdd ? <OnHoldNote wedding={wedding} what="designs" /> : null}
      {hasSome ? (
        <DesignsBody projectId={wedding.id} designs={items} />
      ) : (
        <NoDesigns onAdd={onAdd} />
      )}
      {canAdd ? (
        <DesignSheet
          wedding={wedding}
          design={null}
          isOpen={isAdding}
          onClose={() => setAdding(false)}
          onAdded={(designId) => router.push(weddingDesignHref(wedding.id, designId))}
        />
      ) : null}
    </Stack>
  );
}

/**
 * TW-40, a wedding's designs (Admin-Designs, D-336): the one the family has had longest, then a card for each with its
 * picture, its version and where that stands. The family sees one from the day a version of it is shared.
 *
 *   <WeddingDesigns wedding={wedding} />
 */
export function WeddingDesigns({ wedding }: WeddingDesignsProps) {
  const { canOpen } = useDesignPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <DesignsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Designs aren’t part of your role" />;
  return <OpenDesigns wedding={wedding} />;
}
