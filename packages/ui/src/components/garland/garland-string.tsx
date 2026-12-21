import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { colors } from "@ampm/tokens";

/** The string is drawn 100 wide and stretched between the first and the last flower. */
const DRAWN_WIDTH = 100;

export interface GarlandStringProps {
  readonly size: number;
  readonly sag: number;
}

/**
 * The gold string the marigolds hang on. Gold on every card, so its colour is the token itself and not
 * a class that follows the card.
 */
export function GarlandString({ size, sag }: GarlandStringProps) {
  const half = size / 2;
  return (
    // Absolute: it runs behind the flowers, from the middle of the first to the middle of the last.
    <View className="absolute" style={{ left: half, right: half, top: half - 1, height: sag + 2 }}>
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${DRAWN_WIDTH} ${sag + 2}`}
        preserveAspectRatio="none"
      >
        <Path
          d={`M0 1Q${DRAWN_WIDTH / 2} ${1 + sag * 2} ${DRAWN_WIDTH} 1`}
          fill="none"
          stroke={colors.brand.dark}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </Svg>
    </View>
  );
}
