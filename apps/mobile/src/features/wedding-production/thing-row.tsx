import { useMoveProductionItem } from "@ampm/api-client";
import type { ProductionItem, ProductionStatus } from "@ampm/core";
import { ListItem, Row, Select, Stack, StatusChip, Text } from "@ampm/ui";

import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  isLateThing,
  NEXT_STEPS,
  thingFacts,
  THING_LOOKS,
  THING_STANDINGS,
  thingName,
} from "./production.format";
import type { ProductionPermissions } from "./use-production-permissions";

export interface ThingRowProps {
  readonly projectId: string;
  readonly item: ProductionItem;
  /** What the check it stands behind is called. */
  readonly checkTitle: string | undefined;
  readonly now: Date;
  readonly may: ProductionPermissions;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onChange: () => void;
  readonly onRemove: () => void;
}

/** Says where the thing is. One that is tested says which check that ticks. */
function useMoveThing(projectId: string, { id, version, status: now }: ProductionItem) {
  const move = useMoveProductionItem(projectId);
  const change = useSheetChange(() => undefined);
  const moveTo = (status: ProductionStatus): void => {
    if (status === now || move.isPending) return;
    change(move, { itemId: id, move: { status, version } }, () => ({
      title: `${THING_LOOKS[status].label}, and saved`,
      tone: "success",
    }));
  };
  return { moveTo, isPending: move.isPending };
}

function Actions({ projectId, item, may, onChange, onRemove }: ThingRowProps) {
  const { moveTo, isPending } = useMoveThing(projectId, item);
  const next = NEXT_STEPS[item.status];
  const doors: readonly Door[] = [
    {
      key: "next",
      label: next?.label ?? "",
      icon: "check",
      isBusy: isPending,
      onPress: next ? () => moveTo(next.status) : undefined,
    },
    { key: "change", label: "Change", onPress: onChange },
    { key: "remove", label: "Take it off", onPress: may.canRemove ? onRemove : undefined },
  ];
  return (
    <>
      <Select
        label="Where it is"
        value={item.status}
        options={THING_STANDINGS}
        onChange={moveTo}
        disabled={isPending}
        testID={`thing-${item.id}-standing`}
      />
      <DoorButtons doors={doors} testID={`thing-${item.id}`} />
    </>
  );
}

function Unfolded(props: ThingRowProps) {
  const { item, may, checkTitle } = props;
  return (
    <Stack gap={3} className="pb-4" testID={`thing-${item.id}-more`}>
      {item.notes ? <Text>{item.notes}</Text> : null}
      {checkTitle ? (
        <Text tone="muted">{`Once it is tested, “${checkTitle}” is ticked by itself.`}</Text>
      ) : null}
      {may.canWriteThings ? <Actions {...props} /> : null}
    </Stack>
  );
}

/**
 * One thing a stage needs: what, by when, whose, and where it is; pressed, it shows its notes and moves on in place.
 *
 *   <ThingRow projectId={projectId} item={item} checkTitle="Sound check" now={now} may={may} … />
 */
export function ThingRow(props: ThingRowProps) {
  const { item, checkTitle, now, may, isOpen, onToggle } = props;
  const hasMore = may.canWriteThings || item.notes !== null || checkTitle !== undefined;
  return (
    <Stack className="border-t border-subtle" testID={`thing-${item.id}`}>
      <ListItem
        tone="plain"
        title={thingName(item)}
        titleLines={3}
        subtitle={thingFacts(item, now)}
        trailing={
          <Row gap={1.5} wrap className="shrink justify-end">
            {isLateThing(item, now) ? (
              <StatusChip size="sm" label="Late" tone="warning" icon="clock" />
            ) : null}
            <StatusChip size="sm" {...THING_LOOKS[item.status]} />
          </Row>
        }
        onPress={hasMore ? onToggle : undefined}
        aria-expanded={hasMore ? isOpen : undefined}
        className="border-t-0"
        testID={`thing-${item.id}-open`}
      />
      {isOpen ? <Unfolded {...props} /> : null}
    </Stack>
  );
}
