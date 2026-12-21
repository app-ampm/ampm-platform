import { cn, type ArtName } from "@ampm/ui/styles";

import { art } from "./art";

export interface ArtworkProps {
  readonly name: ArtName;
  /** What it shows, only where the drawing says something the words around it don't. */
  readonly label?: string | undefined;
  /** Size, corners and place: `h-56 w-full rounded-xl`; `object-bottom` keeps the foot of a drawing. */
  readonly className?: string | undefined;
  /** False for the picture a page opens on, which must not wait for a scroll. */
  readonly lazy?: boolean | undefined;
}

/**
 * One of Festival Night's drawings on the website: the kit's Artwork for the DOM. It fills its box. A
 * plain image, not Next's optimiser, which has nothing to resize in a vector drawing.
 *
 *   <Artwork name="wide-front" label="A lake palace at night" lazy={false} className="h-96 w-full" />
 */
export function Artwork({ name, label, className, lazy = true }: ArtworkProps) {
  const { src, width, height } = art[name];
  return (
    <img
      src={src}
      width={width}
      height={height}
      alt={label ?? ""}
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      className={cn("object-cover", className)}
    />
  );
}
