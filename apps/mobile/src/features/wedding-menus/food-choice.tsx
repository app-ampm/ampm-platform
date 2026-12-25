import type { DishFood } from "@ampm/core";
import { SegmentedControl, Stack, Text } from "@ampm/ui";

import { foodName } from "@/features/menus/menu-look";

const FOODS = (["veg", "non_veg"] as const).map((value) => ({ value, label: foodName(value) }));

export interface FoodChoiceProps {
  readonly label: string;
  readonly value: DishFood;
  readonly onChange: (food: DishFood) => void;
  readonly testID: string;
}

/**
 * The green mark or the red one. A dish with egg in it takes the red one, which is what the mark means on a menu in
 * India.
 *
 *   <FoodChoice label="What it is" value={draft.food} onChange={(food) => patch({ food })} testID="dish-food" />
 */
export function FoodChoice({ label, value, onChange, testID }: FoodChoiceProps) {
  return (
    <Stack gap={1.5}>
      <Text variant="label">{label}</Text>
      <SegmentedControl
        fullWidth
        accessibilityLabel={label}
        options={FOODS}
        value={value}
        onChange={(food) => onChange(food === "non_veg" ? "non_veg" : "veg")}
        testID={testID}
      />
      <Text tone="muted" className="text-md">
        With egg in it, it’s non-veg.
      </Text>
    </Stack>
  );
}
