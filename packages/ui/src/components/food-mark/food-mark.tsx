import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { ShapeGlyph } from "../../lib/shape-glyph";
import {
  FOOD_SHAPE_SIZE,
  FOOD_SHAPES,
  foodFrameStyles,
  foodInkStyles,
  type FoodKind,
} from "./food-mark.styles";

export interface FoodMarkProps extends Omit<ViewProps, "children"> {
  readonly of: FoodKind;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * The mark food in India carries, in a square: a green dot for a vegetarian dish, a red triangle for one that is not. A
 * screen reader hears it in words, unless the row it stands in says so already (`aria-hidden`).
 *
 *   <Row gap={3}><FoodMark of="veg" /><Text weight="bold">Paneer tikka</Text></Row>
 */
export function FoodMark({ of, className, ...rest }: FoodMarkProps) {
  return (
    <View
      role="img"
      aria-label={uiCopy.foodMark[of]}
      className={cn(
        "h-5 w-5 shrink-0 items-center justify-center rounded-xs border-2 bg-food-ground",
        foodFrameStyles[of],
        foodInkStyles[of],
        className,
      )}
      {...rest}
    >
      <ShapeGlyph
        d={FOOD_SHAPES[of]}
        width={FOOD_SHAPE_SIZE}
        height={FOOD_SHAPE_SIZE}
        className={foodInkStyles[of]}
      />
    </View>
  );
}
