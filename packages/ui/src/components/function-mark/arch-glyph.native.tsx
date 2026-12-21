import { cssInterop } from "nativewind";
import Svg, { Path } from "react-native-svg";

import { archPath } from "../../lib/shapes";
import type { ArchGlyphProps } from "./arch-glyph.types";

interface GlyphProps extends Omit<ArchGlyphProps, "className"> {
  readonly className?: string;
  readonly color?: string;
}

function Glyph({ width, height, color }: GlyphProps) {
  return (
    <Svg width={width} height={height}>
      <Path d={archPath(width, height, { cusps: 3 })} {...(color ? { fill: color } : {})} />
    </Svg>
  );
}

/** The class's colour arrives as the `color` prop, resolved inside the scope the mark sits in. */
const StyledGlyph = cssInterop(Glyph, {
  className: { target: false, nativeStyleToProp: { color: true } },
});

export function ArchGlyph(props: ArchGlyphProps) {
  return <StyledGlyph {...props} />;
}
