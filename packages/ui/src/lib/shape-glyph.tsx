import Svg, { Path } from "react-native-svg";

import type { ShapeGlyphProps } from "./shape-glyph.types";

/** A filled outline. On the web it is `currentColor`: it takes the colour class of the box around it. */
export function ShapeGlyph({ d, width, height }: ShapeGlyphProps) {
  return (
    <Svg width={width} height={height}>
      <Path d={d} fill="currentColor" />
    </Svg>
  );
}
