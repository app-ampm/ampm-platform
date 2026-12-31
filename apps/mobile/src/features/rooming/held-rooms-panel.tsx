import { useRoomBlocks, useRoomRates } from "@ampm/api-client";
import type { WeddingProjectSummary } from "@ampm/core";
import { Button, InternalPanel, SectionError, Skeleton } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { useRoomPermissions } from "@/features/wedding-rooms/use-room-permissions";
import { weddingRoomsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { heldRows } from "./held-rooms.format";

export interface HeldRoomsPanelProps {
  readonly wedding: WeddingProjectSummary;
}

/**
 * What the hotels hold for the wedding, by when the rest goes back, and what AMPM pays for a room (ARooming's locked
 * panel): each only for whoever may read it, the rate behind a permission of its own.
 *
 *   <HeldRoomsPanel wedding={wedding} />
 */
export function HeldRoomsPanel({ wedding }: HeldRoomsPanelProps) {
  const { canOpen, canReadRates } = useRoomPermissions(wedding);
  const link = usePageLink();
  const held = useRoomBlocks(wedding.id, { enabled: canOpen });
  const paid = useRoomRates(wedding.id, { enabled: canOpen && canReadRates });
  if (!canOpen) return null;
  if (held.isError) {
    return (
      <SectionError
        title="What the hotels hold"
        error={held.error}
        onRetry={() => void held.refetch()}
      />
    );
  }
  if (held.data?.blocks.length === 0) return null;
  const rates = paid.data
    ? new Map(paid.data.items.map(({ blockId, ourRate }) => [blockId, ourRate]))
    : null;
  return (
    <InternalPanel className="md:px-8 md:py-6" testID="rooming-held">
      {held.data ? (
        <>
          <FactRows items={heldRows(held.data.blocks, rates, new Date())} isNarrow />
          <Button
            variant="link"
            size="sm"
            className="self-start"
            {...link(weddingRoomsHref(wedding.id))}
            testID="rooming-held-open"
          >
            See the rooms held
          </Button>
        </>
      ) : (
        <Skeleton className="h-28 w-full rounded-md" />
      )}
    </InternalPanel>
  );
}
