import { cssInterop } from "nativewind";

import { icons } from "./icon.registry";
import type { IconGlyphProps } from "./icon-glyph.types";

interface GlyphProps extends Omit<IconGlyphProps, "className"> {
  readonly className?: string;
  readonly color?: string;
}

function Glyph({ name, pixels, filled, color }: GlyphProps) {
  const Drawing = icons[name];
  return (
    <Drawing
      size={pixels}
      strokeWidth={2}
      {...(color ? { color } : {})}
      {...(filled && color ? { fill: color } : {})}
    />
  );
}

/** The class's colour arrives as the `color` prop, resolved inside the scope the icon sits in. */
const StyledGlyph = cssInterop(Glyph, {
  className: { target: false, nativeStyleToProp: { color: true } },
});

export function IconGlyph(props: IconGlyphProps) {
  return <StyledGlyph {...props} />;
}
