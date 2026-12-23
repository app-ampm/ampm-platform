import { View } from "react-native";

import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { Text } from "../text";
import type { PinCorner } from "./picture-place";

export interface PinMarkProps {
  /** Null shows a plus: a comment that is still being written. */
  readonly number: number | null;
  /** Whether it is the one that is looked at: peacock instead of gold. */
  readonly isSelected?: boolean | undefined;
  /** Where it points, on a picture; round all over without one, in a list. */
  readonly corner?: PinCorner | undefined;
}

/** The one corner that isn't round is the one that points. */
function pointingCorner({ isLeftOf, isUnder }: PinCorner): string {
  if (isUnder) return isLeftOf ? "rounded-tr-none" : "rounded-tl-none";
  return isLeftOf ? "rounded-br-none" : "rounded-bl-none";
}

/**
 * The number of a comment, the same on its pin and beside its words (App-Approve). Whoever draws it says what the
 * number means: alone it has nothing for a screen reader.
 *
 *   <PinMark number={2} isSelected={id === selectedId} />
 */
export function PinMark({ number, isSelected = false, corner }: PinMarkProps) {
  const ink = isSelected ? "onHighlight" : "onBrand";
  return (
    <View
      aria-hidden
      className={cn(
        // The night's own colours wherever it stands: on a picture, a paper card or the page.
        "on-night h-9.5 w-9.5 items-center justify-center rounded-full",
        corner && cn("border-2 border-strong", pointingCorner(corner)),
        isSelected ? "bg-highlight" : "bg-brand",
      )}
    >
      {number === null ? (
        <Icon name="plus" size="sm" tone={ink} />
      ) : (
        <Text variant="data" tone={ink}>
          {String(number)}
        </Text>
      )}
    </View>
  );
}
