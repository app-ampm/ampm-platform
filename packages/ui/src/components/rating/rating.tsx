import { View } from "react-native";

import { RATING_MAX } from "@ampm/core";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { RatingFlower } from "./rating-flower";

/** The marigolds there are to give: 1 to 5. */
export const FLOWERS = Array.from({ length: RATING_MAX }, (_, index) => index + 1);

export interface RatingProps {
  /** How many of the five are given, from 1 to 5. */
  readonly value: number;
  readonly on?: "night" | "paper" | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * How many marigolds out of five somebody gave, to look at. `RatingInput` is the one to give them with.
 *
 *   <Rating value={4} on="paper" />
 */
export function Rating({ value, on = "night", className, testID }: RatingProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={uiCopy.rating.given(value, RATING_MAX)}
      className={cn("flex-row gap-1.5", className)}
      testID={testID}
    >
      {FLOWERS.map((flower) => (
        <View key={flower} className="w-6">
          <RatingFlower isGiven={flower <= value} on={on} />
        </View>
      ))}
    </View>
  );
}
