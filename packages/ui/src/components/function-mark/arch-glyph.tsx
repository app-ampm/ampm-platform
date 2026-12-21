import Svg, { Path } from "react-native-svg";

import { archPath } from "../../lib/shapes";
import type { ArchGlyphProps } from "./arch-glyph.types";

/** On the web the arch is `currentColor`: it takes the colour class of the box around it. */
export function ArchGlyph({ width, height }: ArchGlyphProps) {
  return (
    <Svg width={width} height={height}>
      <Path d={archPath(width, height, { cusps: 3 })} fill="currentColor" />
    </Svg>
  );
}
