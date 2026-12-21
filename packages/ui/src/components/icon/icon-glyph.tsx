import { icons } from "./icon.registry";
import type { IconGlyphProps } from "./icon-glyph.types";

/** On the web the drawing is `currentColor`: it takes the colour class of the box around it. */
export function IconGlyph({ name, pixels, filled }: IconGlyphProps) {
  const Glyph = icons[name];
  return (
    <Glyph
      size={pixels}
      color="currentColor"
      strokeWidth={2}
      {...(filled ? { fill: "currentColor" } : {})}
    />
  );
}
