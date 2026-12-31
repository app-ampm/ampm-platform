import { View } from "react-native";

import type { ComparedDish } from "@ampm/core";
import { Badge, FoodMark, Text } from "@ampm/ui";

import { changeName, dishDetail } from "./menu-look";

export interface DishRowProps {
  readonly compared: ComparedDish;
  readonly testID?: string | undefined;
}

/**
 * One dish of a course: its green or red mark, its name and what is in it, and whether it is new or changed since the
 * version before.
 *
 *   <DishRow compared={{ dish, change: "new" }} />
 */
export function DishRow({ compared: { dish, change }, testID }: DishRowProps) {
  const detail = dishDetail(dish);
  return (
    <View
      role="listitem"
      className="min-h-14 flex-row items-center gap-3 border-t border-subtle py-2"
      testID={testID}
    >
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
    </View>
  );
}
