import { useMe, useMoveProductionItem } from "@ampm/api-client";
import type { ProductionItem, ProductionStatus } from "@ampm/core";
import { Button, Select, Stack, Text, useLayoutAt } from "@ampm/ui";

import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  NEXT_STEPS,
  THING_LOOKS,
  THING_STANDINGS,
  thingKind,
  thingMarks,
  thingOwner,
} from "./production.format";
import { ProductionRow, type ProductionColumn } from "./production-row";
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

export const THING_COLUMNS: readonly ProductionColumn[] = [
  { key: "count", header: "How many", width: "w-1/6" },
  { key: "who", header: "Who sees to it", width: "w-1/4" },
];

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
  const isPhone = !useLayoutAt("md");
  const next = NEXT_STEPS[item.status];
  const doors: readonly Door[] = [
    { key: "change", label: "Change", onPress: onChange },
    { key: "remove", label: "Take it off", onPress: may.canRemove ? onRemove : undefined },
  ];
  return (
    <>
      {/* Its next step is said on the lawn, one-handed: 56 tall and as wide as the phone there. */}
      {next ? (
        <Button
          variant="secondary"
          size={isPhone ? "lg" : "md"}
          fullWidth={isPhone}
          className={isPhone ? "" : "self-start"}
          icon="check"
          loading={isPending}
          onPress={() => moveTo(next.status)}
          testID={`thing-${item.id}-next`}
        >
          {next.label}
        </Button>
      ) : null}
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
    <Stack gap={4} className="pb-5 pt-1.5 md:w-2/3" testID={`thing-${item.id}-more`}>
      {item.notes ? <Text>{item.notes}</Text> : null}
      {checkTitle ? (
        <Text className="text-sm">{`Once it is tested, “${checkTitle}” is ticked by itself.`}</Text>
      ) : null}
      {may.canWriteThings ? <Actions {...props} /> : null}
    </Stack>
  );
}

/**
 * One thing a stage needs (AProduction's "Stage needs"): what, how many, whose, and where it is; pressed, it shows its
 * notes and moves on in place.
 *
 *   <ThingRow projectId={projectId} item={item} checkTitle="Sound check" now={now} may={may} … />
 */
export function ThingRow(props: ThingRowProps) {
  const { item, checkTitle, now, may, isOpen, onToggle } = props;
  const readerId = useMe().data?.principal.userId;
  const hasMore = may.canWriteThings || item.notes !== null || checkTitle !== undefined;
  const from = item.vendor ? `from ${item.vendor.name}` : null;
  const who = [thingOwner(item, readerId) ?? "Nobody yet", from].filter(Boolean).join(", ");
  return (
    <ProductionRow
      title={item.description}
      detail={thingKind(item, now)}
      columns={THING_COLUMNS}
      values={{ count: String(item.quantity), who }}
      marks={thingMarks(item, now)}
      isOpen={isOpen}
      onToggle={hasMore ? onToggle : undefined}
      testID={`thing-${item.id}`}
    >
      <Unfolded {...props} />
    </ProductionRow>
  );
}
