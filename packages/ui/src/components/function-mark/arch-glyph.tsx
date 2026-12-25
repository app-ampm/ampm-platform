import { ShapeGlyph } from "../../lib/shape-glyph";
import type { ShapeGlyphProps } from "../../lib/shape-glyph.types";
import { archPath } from "../../lib/shapes";

/** The arch of a wedding function, filled with its colour. */
export function ArchGlyph(props: Omit<ShapeGlyphProps, "d">) {
  const { width, height } = props;
  return <ShapeGlyph d={archPath(width, height, { cusps: 3 })} {...props} />;
}
