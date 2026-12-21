import type { IconName } from "./icon.registry";

export interface IconGlyphProps {
  readonly name: IconName;
  readonly pixels: number;
  readonly filled: boolean;
  /** The colour class (`text-accent`). */
  readonly className: string;
}
