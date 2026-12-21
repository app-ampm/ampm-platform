import { cssInterop } from "nativewind";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { archPath } from "../../lib/shapes";
import type { ArchFrameProps } from "./arch-frame.types";
import { ARCH_EDGE, archBehindStyles, archEdgeStyles } from "./arch-image.styles";

interface LayerProps {
  readonly d: string;
  /** Moves the drawing in from the box's corner. */
  readonly inset?: number;
  readonly className?: string;
  readonly color?: string;
}

/** One colour with a hole in it: what the two outlines in `d` don't share is filled. */
function Layer({ d, inset = 0, color }: LayerProps) {
  return color ? <Path d={d} x={inset} y={inset} fill={color} fillRule="evenodd" /> : null;
}

/**
 * The class's colour arrives as the `color` prop, resolved in the scope of the card the arch stands on.
 * One class to a layer: two on one component overwrite each other, and the gold edge went missing.
 */
const StyledLayer = cssInterop(Layer, {
  className: { target: false, nativeStyleToProp: { color: true } },
});

/**
 * On iOS and Android, which cannot cut a view to a shape: the picture in its box, and over it the edge
 * and the colour the arch stands on, with the arch left open.
 */
export function ArchFrame({ width, height, edge, behind, children }: ArchFrameProps) {
  const inner = archPath(width - 2 * ARCH_EDGE, height - ARCH_EDGE);
  return (
    <View className="overflow-hidden" style={{ width, height }}>
      {children}
      {/* Absolute: the cover lies over the picture. */}
      <View className="absolute inset-0">
        <Svg width={width} height={height}>
          {edge === "none" ? null : (
            // Everything outside the picture's arch in the edge's colour; the cover then trims it.
            <StyledLayer
              d={`M${-ARCH_EDGE} ${-ARCH_EDGE}h${width}v${height}h${-width}Z${inner}`}
              inset={ARCH_EDGE}
              className={archEdgeStyles[edge]}
            />
          )}
          <StyledLayer
            d={`M0 0H${width}V${height}H0Z${archPath(width, height)}`}
            className={archBehindStyles[behind]}
          />
        </Svg>
      </View>
    </View>
  );
}
