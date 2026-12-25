import { cssInterop } from "nativewind";
import Svg, { Path } from "react-native-svg";

import type { ShapeGlyphProps } from "./shape-glyph.types";

interface GlyphProps extends Omit<ShapeGlyphProps, "className"> {
  readonly className?: string;
  readonly color?: string;
}

function Glyph({ d, width, height, color }: GlyphProps) {
  return (
    <Svg width={width} height={height}>
      <Path d={d} {...(color ? { fill: color } : {})} />
    </Svg>
  );
}

/** The class's colour arrives as the `color` prop, resolved inside the scope the shape sits in. */
const StyledGlyph = cssInterop(Glyph, {
  className: { target: false, nativeStyleToProp: { color: true } },
});

export function ShapeGlyph(props: ShapeGlyphProps) {
  return <StyledGlyph {...props} />;
}
