import { Pressable, View } from "react-native";

import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { PinMark } from "./pin-mark";
import { pinCorner, type PicturePlace, type PinCorner } from "./picture-place";

/** What is said about one place in the picture. */
export interface PicturePinSpec extends PicturePlace {
  readonly id: string;
  readonly number: number;
  /** What a screen reader says for it: "Comment 2, Kabir: Move the dance floor closer to the lake." */
  readonly label: string;
}

const percent = (value: number): `${number}%` => `${value * 100}%`;

/** Hung from the edges its point is measured from, so that its corner stays on the point at any size. */
const hungAt = ({ x, y }: PicturePlace, { isLeftOf, isUnder }: PinCorner) => ({
  ...(isLeftOf ? { right: percent(1 - x) } : { left: percent(x) }),
  ...(isUnder ? { top: percent(y) } : { bottom: percent(1 - y) }),
});

/** Keeps the mark on its point inside the larger space that takes the press. */
const cornerInTarget = ({ isLeftOf, isUnder }: PinCorner): string =>
  cn(isLeftOf ? "items-end" : "items-start", isUnder ? "justify-start" : "justify-end");

export interface PicturePinProps {
  readonly pin: PicturePinSpec;
  readonly isSelected: boolean;
  readonly onPress: (id: string) => void;
}

/** One numbered pin on a picture; pressing it shows what was said there. */
export function PicturePin({ pin, isSelected, onPress }: PicturePinProps) {
  const corner = pinCorner(pin);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pin.label}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onPress(pin.id)}
      // Absolute: it stands on its place in the picture, a run-time number.
      className={cn("absolute h-touch w-touch rounded", cornerInTarget(corner), focusRingStyles)}
      style={hungAt(pin, corner)}
      testID={`pin-${pin.id}`}
    >
      <PinMark corner={corner} number={pin.number} isSelected={isSelected} />
    </Pressable>
  );
}

/** Where a comment that is still being written will stand. */
export function NewPin({ place }: { readonly place: PicturePlace }) {
  const corner = pinCorner(place);
  return (
    <View
      // Absolute, as the numbered ones.
      className={cn("absolute h-touch w-touch", cornerInTarget(corner))}
      style={hungAt(place, corner)}
      pointerEvents="none"
      testID="pin-new"
    >
      <PinMark corner={corner} number={null} isSelected />
    </View>
  );
}
