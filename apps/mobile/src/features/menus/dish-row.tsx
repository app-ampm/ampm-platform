import { Pressable, View } from "react-native";

import type { ComparedDish } from "@ampm/core";
import { Badge, cn, focusRingStyles, FoodMark, Icon, pressableRowStyles, Text } from "@ampm/ui";

import { changeName, dishDetail, dishSpoken } from "./menu-look";

export interface DishRowProps {
  readonly compared: ComparedDish;
  /** Opens it to change; left out where it is only read. */
  readonly onChange?: (() => void) | undefined;
  readonly testID?: string | undefined;
}

const ROW = "min-h-14 flex-row items-center gap-3 border-t border-subtle py-2";

function DishWords({ compared, isChanged }: { compared: ComparedDish; isChanged: boolean }) {
  const { dish, change } = compared;
  const detail = dishDetail(dish);
  return (
    <>
      <FoodMark of={dish.food} />
      <View className="min-w-0 flex-1">
        <Text weight="bold">{dish.name}</Text>
        {detail ? (
          <Text tone="muted" className="text-md">
            {detail}
          </Text>
        ) : null}
      </View>
      {change ? <Badge label={changeName(change)} size="md" className="self-center" /> : null}
      {isChanged ? <Icon name="edit" size="sm" tone="muted" /> : null}
    </>
  );
}

/**
 * One dish of a course: its green or red mark, its name and what is in it, and whether it is new or changed since the
 * version before. With `onChange` the whole row is the way to change it.
 *
 *   <DishRow compared={{ dish, change: "new" }} />
 */
export function DishRow({ compared, onChange, testID }: DishRowProps) {
  if (!onChange) {
    return (
      <View role="listitem" className={ROW} testID={testID}>
        <DishWords compared={compared} isChanged={false} />
      </View>
    );
  }
  return (
    <View role="listitem">
      <Pressable
        role="button"
        accessibilityLabel={`Change ${dishSpoken(compared)}`}
        onPress={onChange}
        className={cn(ROW, pressableRowStyles, focusRingStyles)}
        testID={testID}
      >
        <DishWords compared={compared} isChanged />
      </Pressable>
    </View>
  );
}
