import { useTickClosing } from "@ampm/api-client";
import type { ClosingItem } from "@ampm/core";
import { Checkbox, ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { closingTitle, isTicked, itemChip, itemLine, leaveLines, whoseItem } from "./closing-items";

export interface ClosingRowProps {
  readonly projectId: string;
  readonly item: ClosingItem;
  /** Whether the reader ticks it now. */
  readonly canSettle: boolean;
  /** What can be done about it besides; shown once the line is pressed. */
  readonly doors: readonly Door[];
  readonly isOpen: boolean;
  readonly onToggle: () => void;
}

const nothingToSay = (): null => null;
const testIDOf = ({ key }: Pick<ClosingItem, "key">): string => `closing-${key}`;

/** The box: it can be ticked once nothing of the item is open. */
function TickBox({
  projectId,
  item,
  canSettle,
}: Pick<ClosingRowProps, "projectId" | "item" | "canSettle">) {
  const tick = useTickClosing(projectId);
  const change = useSheetChange(() => undefined);
  const isSet = isTicked(item);
  const { key, version, open } = item;
  const onTick = (): void => {
    if (!tick.isPending) change(tick, { key, isTicked: !isSet, version }, nothingToSay);
  };
  return (
    <Checkbox
      hideLabel
      label={closingTitle(key)}
      checked={isSet}
      disabled={!canSettle || open !== null || tick.isPending}
      onCheckedChange={onTick}
      testID={`${testIDOf(item)}-tick`}
    />
  );
}

/** Where it waits for an answer, or whose it is, where there is room for it. */
function Trailing({ item }: Pick<ClosingRowProps, "item">) {
  const chip = itemChip(item);
  if (chip) return <StatusChip size="sm" {...chip} />;
  return (
    <Text tone="muted" className="hidden md:flex">
      {whoseItem(item.key)}
    </Text>
  );
}

/**
 * One item of the closing list: a box that is ticked in place, what is still open of it, and behind the line what else can
 * be done.
 *
 *   <ClosingRow projectId={id} item={item} canSettle={canSettle} doors={doors} isOpen={isOpen} onToggle={toggle} />
 */
export function ClosingRow(props: ClosingRowProps) {
  const { item, doors, isOpen, onToggle } = props;
  const testID = testIDOf(item);
  const hasDoors = doors.some(({ onPress }) => onPress !== undefined);
  return (
    <Stack className="border-t border-subtle" testID={testID}>
      <Row gap={1}>
        <TickBox {...props} />
        <ListItem
          tone="plain"
          title={closingTitle(item.key)}
          titleLines={2}
          subtitle={itemLine(item)}
          subtitleLines={4}
          trailing={<Trailing item={item} />}
          onPress={hasDoors ? onToggle : undefined}
          aria-expanded={hasDoors ? isOpen : undefined}
          className="min-w-0 flex-1 border-t-0"
          testID={`${testID}-open`}
        />
      </Row>
      {leaveLines(item).map((line) => (
        <Text key={line} className="pb-2 pl-14 text-md">
          {line}
        </Text>
      ))}
      {isOpen ? <DoorButtons doors={doors} testID={testID} className="pb-3 pl-14" /> : null}
    </Stack>
  );
}
