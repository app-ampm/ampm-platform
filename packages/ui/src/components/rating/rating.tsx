import { RATING_MAX } from "@ampm/core";

import { uiCopy } from "../../copy";
import { Text } from "../text";

export interface RatingProps {
  /** How many of the five are given, from 1 to 5. */
  readonly value: number;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * How many out of five somebody gave, in words. `RatingInput` is the one to give them with.
 *
 *   <Rating value={4} />
 */
export function Rating({ value, ...rest }: RatingProps) {
  return (
    <Text variant="heading" accessibilityRole="none" {...rest}>
      {uiCopy.rating.given(value, RATING_MAX)}
    </Text>
  );
}
