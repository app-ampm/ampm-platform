import { cssInterop } from "nativewind";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { archPath } from "../../lib/shapes";
import type { ArchFrameProps } from "./arch-frame.types";
import { ARCH_EDGE, archBehindStyles, archEdgeStyles } from "./arch-image.styles";

interface CoverProps {
  readonly width: number;
  readonly height: number;
  readonly behindClassName: string;
  readonly edgeClassName?: string | undefined;
  readonly behindColor?: string;
  readonly edgeColor?: string;
}

/** The arch as it is drawn inside the picture's box, `inset` smaller on both sides and at the top. */
function outline(width: number, height: number, inset: number) {
  return { d: archPath(width - 2 * inset, height - inset), x: inset, y: inset };
}

function Cover({ width, height, behindColor, edgeClassName, edgeColor }: CoverProps) {
  const box = `M0 0H${width}V${height}H0Z`;
  const inner = outline(width, height, ARCH_EDGE);
  return (
    <Svg width={width} height={height}>
      {edgeClassName && edgeColor ? (
        // Everything outside the picture's arch in the edge's colour; the cover then trims it.
        <Path
          d={`M${-inner.x} ${-inner.y}h${width}v${height}h${-width}Z${inner.d}`}
          x={inner.x}
          y={inner.y}
          fill={edgeColor}
          fillRule="evenodd"
        />
      ) : null}
      {behindColor ? (
        <Path d={`${box}${archPath(width, height)}`} fill={behindColor} fillRule="evenodd" />
      ) : null}
    </Svg>
  );
}

/** The two colours come from classes, resolved in the scope of the card the arch stands on. */
const StyledCover = cssInterop(Cover, {
  behindClassName: { target: false, nativeStyleToProp: { color: "behindColor" } },
  edgeClassName: { target: false, nativeStyleToProp: { color: "edgeColor" } },
});

/**
 * On iOS and Android, which cannot cut a view to a shape: the picture in its box, and over it the edge
 * and the colour the arch stands on, with the arch left open.
 */
export function ArchFrame({ width, height, edge, behind, children }: ArchFrameProps) {
  return (
    <View className="overflow-hidden" style={{ width, height }}>
      {children}
      {/* Absolute: the cover lies over the picture. */}
      <View className="absolute inset-0">
        <StyledCover
          width={width}
          height={height}
          behindClassName={archBehindStyles[behind]}
          {...(edge === "none" ? {} : { edgeClassName: archEdgeStyles[edge] })}
        />
      </View>
    </View>
  );
}
