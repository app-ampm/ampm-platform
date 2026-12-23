import { useRouter } from "expo-router";
import { useState } from "react";

import { useDesigns, useMe } from "@ampm/api-client";
import type { DesignListItem, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  Callout,
  EmptyState,
  Grid,
  Row,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { weddingDesignHref } from "@/features/weddings/weddings.format";

import { DesignCard } from "./design-card";
import { DesignSheet } from "./design-sheet";
import { designsStanding } from "./designs.format";
import { useDesignPermissions } from "./use-design-permissions";
import { WaitingDesign } from "./waiting-design";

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

/** Those put away, out of the way until somebody asks for them. */
function PutAway({ projectId, designs }: CardsProps) {
  const [isOpen, setOpen] = useState(false);
  if (designs.length === 0) return null;
  return (
    <Stack gap={3.5}>
      <Row>
        <Button
          variant="night"
          size="sm"
          iconEnd={isOpen ? "chevron-up" : "chevron-down"}
          aria-expanded={isOpen}
          onPress={() => setOpen(!isOpen)}
          testID="designs-put-away"
        >
          {designs.length === 1 ? "One put away" : `${designs.length} put away`}
        </Button>
      </Row>
      {isOpen ? <Cards projectId={projectId} designs={designs} /> : null}
    </Stack>
  );
}

/** The one the family has had longest over the rest, and those put away under them. */
function DesignsBody({ projectId, designs }: CardsProps) {
  const inUse = designs.filter(({ status }) => status !== "archived");
  const waiting = inUse.find(({ status }) => status === "review");
  const others = inUse.filter((design) => design !== waiting);
  return (
    <>
      {waiting ? <WaitingDesign projectId={projectId} design={waiting} /> : null}
      {others.length > 0 ? <Cards projectId={projectId} designs={others} /> : null}
      <PutAway
        projectId={projectId}
        designs={designs.filter(({ status }) => status === "archived")}
      />
    </>
  );
}

interface HeadingProps {
  readonly designs: readonly DesignListItem[];
  /** Left out for someone who adds none, and while the empty page asks for the first. */
  readonly onAdd: (() => void) | undefined;
}

const Heading = ({ designs, onAdd }: HeadingProps) => (
  <Row gap={4} justify="between" align="end" wrap>
    <Stack className="min-w-48 flex-1">
      <Text variant="title" accessibilityRole="header">
        Designs
      </Text>
      {designs.length > 0 ? <Text tone="muted">{designsStanding(designs)}</Text> : null}
    </Stack>
    {designs.length > 0 && onAdd ? (
      <Button icon="plus" onPress={onAdd} testID="design-add">
        Add a design
      </Button>
    ) : null}
  </Row>
);

const NoDesigns = ({ onAdd }: Pick<HeadingProps, "onAdd">) => (
  <EmptyState
    icon="image"
    title="No designs yet"
    description={
      onAdd
        ? "Add the sangeet stage, the invitation, or a mood board. The family sees nothing until you share it."
        : "They show here once somebody adds one."
    }
    action={onAdd ? { label: "Add a design", variant: "primary", onPress: onAdd } : undefined}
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
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  return (
    <Stack gap={4.5} testID="wedding-designs">
      <Heading designs={items} onAdd={onAdd} />
      {wedding.status === "on_hold" && canAdd ? (
        <Callout kind="info" title="The wedding is on hold">
          You can work on its designs. Nothing goes to the family until it goes on.
        </Callout>
      ) : null}
      {items.length === 0 ? (
        <NoDesigns onAdd={onAdd} />
      ) : (
        <DesignsBody projectId={wedding.id} designs={items} />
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
