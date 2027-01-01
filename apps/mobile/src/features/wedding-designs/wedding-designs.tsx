import { useRouter } from "expo-router";
import { useState } from "react";

import { useDesigns, useMe } from "@ampm/api-client";
import type { DesignListItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, SectionError, Skeleton } from "@ampm/ui";

import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingDesignHref } from "@/features/weddings/weddings.format";

import { DesignSheet } from "./design-sheet";
import { DesignTile } from "./design-tile";
import { designsStanding, waitingFirst } from "./designs.format";
import { useDesignPermissions } from "./use-design-permissions";

const ADD = "Add a design";

/** Two beside each other from a tablet up, as a wedding's functions stand (AFuncsTeam). */
const TWO = { base: 1, md: 2, lg: 2 } as const;

export interface WeddingDesignsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface TilesProps {
  readonly projectId: string;
  readonly designs: readonly DesignListItem[];
}

const Tiles = ({ projectId, designs }: TilesProps) => (
  <Grid columns={TWO} gap={4}>
    {designs.map((design) => (
      <DesignTile key={design.id} projectId={projectId} design={design} />
    ))}
  </Grid>
);

/** Those in use, what waits first, and those put away under them. */
function DesignsBody({ projectId, designs }: TilesProps) {
  const inUse = designs.filter(({ status }) => status !== "archived");
  const away = designs.filter(({ status }) => status === "archived");
  return (
    <>
      {inUse.length > 0 ? <Tiles projectId={projectId} designs={waitingFirst(inUse)} /> : null}
      <PutAwayFold count={away.length}>
        <Tiles projectId={projectId} designs={away} />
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
  <Grid columns={TWO} gap={4} testID="designs-loading">
    <Skeleton className="h-96 w-full rounded-md" />
    <Skeleton className="h-96 w-full rounded-md" />
  </Grid>
);

/** The sheet for a new one, whose own page opens once it is there. */
function AddDesign({ wedding, isOpen, onClose }: WeddingDesignsProps & AddingProps) {
  const router = useRouter();
  return (
    <DesignSheet
      wedding={wedding}
      design={null}
      isOpen={isOpen}
      onClose={onClose}
      onAdded={(designId) => router.push(weddingDesignHref(wedding.id, designId))}
    />
  );
}

interface AddingProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

function OpenDesigns({ wedding }: WeddingDesignsProps) {
  const { canAdd } = useDesignPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const { data, isError, error, refetch } = useDesigns(wedding.id);
  const items = data?.items ?? [];
  const hasSome = items.length > 0;
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  const line = hasSome ? `${weddingDays(wedding)}. ${designsStanding(items)}` : undefined;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="designs"
        line={line}
        actions={
          hasSome && onAdd ? (
            <Button onPress={onAdd} testID="design-add">
              {ADD}
            </Button>
          ) : undefined
        }
      />
      {canAdd && data ? <OnHoldNote wedding={wedding} what="designs" /> : null}
      {!data && !isError ? <DesignsLoading /> : null}
      {!data && isError ? (
        <SectionError title="Designs" error={error} onRetry={() => void refetch()} />
      ) : null}
      {data && !hasSome ? <NoDesigns onAdd={onAdd} /> : null}
      {hasSome ? <DesignsBody projectId={wedding.id} designs={items} /> : null}
      {canAdd ? (
        <AddDesign wedding={wedding} isOpen={isAdding} onClose={() => setAdding(false)} />
      ) : null}
    </>
  );
}

/**
 * TW-40, a wedding's designs (D-336): a panel for each in a grid of two, as its functions stand (AFuncsTeam), with its
 * picture, its version and where that is; what waits for an answer comes first. The family sees one from the day a
 * version of it is shared.
 *
 *   <WeddingDesigns wedding={wedding} />
 */
export function WeddingDesigns({ wedding }: WeddingDesignsProps) {
  const { canOpen } = useDesignPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenDesigns wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="designs" />
      {isKnown ? (
        <EmptyState icon="lock" title="Designs aren’t part of your role" />
      ) : (
        <DesignsLoading />
      )}
    </>
  );
}
