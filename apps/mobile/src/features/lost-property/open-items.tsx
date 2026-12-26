import { Pressable, View } from "react-native";

import type { DayFunction, LostItem } from "@ampm/core";
import { cn, focusRingStyles, Icon, pressableRowStyles, StatusChip, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useSteadyPhotos } from "@/features/record-photos/use-steady-photos";

import { foundWords, itemSummary, lookOf } from "./lost-property.format";

interface ItemRowProps {
  readonly item: LostItem;
  readonly functions: readonly DayFunction[];
  readonly onOpen: (itemId: string) => void;
}

/** Its first photo, or a sign where it has none. */
function Picture({ item }: Pick<ItemRowProps, "item">) {
  const [first] = useSteadyPhotos(item.photos);
  if (first) {
    return (
      <MediaImage
        uri={first.thumbnailUrl}
        alt=""
        radius="none"
        cachePolicy="memory"
        className="h-16 w-16 overflow-hidden rounded-lg"
      />
    );
  }
  return (
    <View className="h-16 w-16 items-center justify-center rounded-lg bg-surface-inset">
      <Icon name="search" />
    </View>
  );
}

function ItemRow({ item, functions, onOpen }: ItemRowProps) {
  const { label, tone } = lookOf(item);
  return (
    <Pressable
      onPress={() => onOpen(item.id)}
      accessibilityRole="button"
      accessibilityLabel={itemSummary(item, functions)}
      className={cn(
        "flex-row items-center gap-3 rounded-2xl border-t border-subtle px-2 py-3",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`lost-${item.id}`}
    >
      <Picture item={item} />
      <View className="min-w-0 flex-1 gap-1">
        <Text weight="extrabold">{item.what}</Text>
        <Text tone="muted" className="text-md">
          {foundWords(item, functions)}
        </Text>
        <StatusChip {...{ label, tone }} size="sm" className="self-start" />
      </View>
      <Icon name="chevron-right" />
    </Pressable>
  );
}

export interface OpenItemsProps extends Omit<ItemRowProps, "item"> {
  readonly items: readonly LostItem[];
}

/**
 * What was found and is still to be given back, each with what it looks like; a press opens it.
 *
 *   <OpenItems items={open} functions={functions} onOpen={open} />
 */
export function OpenItems({ items, ...rest }: OpenItemsProps) {
  if (items.length === 0) return null;
  return (
    <Panel title="To give back" testID="lost-open">
      <RowList>
        {items.map((item) => (
          <ItemRow key={item.id} item={item} {...rest} />
        ))}
      </RowList>
    </Panel>
  );
}
