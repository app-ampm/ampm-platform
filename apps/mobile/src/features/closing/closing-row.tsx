import { View } from "react-native";

import { useTickClosing } from "@ampm/api-client";
import type { ClosingItem } from "@ampm/core";
import { Button, Checkbox, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { usePageLink } from "@/navigation/use-page-link";

import { closingTitle, isTicked, itemLine, itemMark, leaveLines, placeOf } from "./closing-items";

export interface ClosingRowProps {
  readonly projectId: string;
  readonly item: ClosingItem;
  /** Whether the reader ticks it now. */
  readonly canSettle: boolean;
  /** What can be done about leave to close without it, under its words. */
  readonly doors: readonly Door[];
}

const nothingToSay = (): null => null;
const testIDOf = ({ key }: Pick<ClosingItem, "key">): string => `closing-${key}`;

/** The box: it can be ticked once nothing of the item is open. */
function TickBox({ projectId, item, canSettle }: Omit<ClosingRowProps, "doors">) {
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
      // The box is in line with the title over the list, and its 44 reach past it.
      className="-ml-2.5 shrink-0"
      testID={`${testIDOf(item)}-tick`}
    />
  );
}

/** The way to the page it is settled on. */
function SeeIt({ projectId, item }: Pick<ClosingRowProps, "projectId" | "item">) {
  const link = usePageLink();
  const place = placeOf(item.key);
  if (!place) return null;
  return (
    <Button
      variant="link"
      size="sm"
      {...link(place(projectId))}
      accessibilityLabel={`See it: ${closingTitle(item.key)}`}
      testID={`${testIDOf(item)}-place`}
    >
      See it
    </Button>
  );
}

function Words({ item }: Pick<ClosingRowProps, "item">) {
  const mark = itemMark(item);
  return (
    <View className="min-w-0 flex-1">
      <Text weight="semibold" tone="primary" className="text-md">
        {closingTitle(item.key)}
      </Text>
      <Text className="text-sm">{itemLine(item, new Date())}</Text>
      {leaveLines(item).map((line) => (
        <Text key={line} className="pt-1 text-sm">
          {line}
        </Text>
      ))}
      {mark ? (
        <View className="pt-1.5">
          <StatusMark {...mark} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * One item of the closing list (AClosing): a box that is ticked in place, what is still open of it or who ticked it, and
 * the way to where it is settled.
 *
 *   <ClosingRow projectId={id} item={item} canSettle={canSettle} doors={doors} />
 */
export function ClosingRow({ doors, ...row }: ClosingRowProps) {
  const testID = testIDOf(row.item);
  return (
    <View className="border-t border-subtle py-2" testID={testID}>
      <View className="min-h-11 flex-row items-start gap-1.5">
        <TickBox {...row} />
        <Words item={row.item} />
        <SeeIt {...row} />
      </View>
      <DoorButtons doors={doors} testID={testID} className="pb-1.5 pl-10 pt-2" />
    </View>
  );
}
