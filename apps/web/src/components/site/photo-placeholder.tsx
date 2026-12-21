import { cn, type SceneName } from "@ampm/ui/styles";

import { Artwork } from "./artwork";
import { SITE_COPY } from "./site-copy";

export interface PhotoPlaceholderProps {
  /** The drawing: `sceneFor(destination.name)`, or a function's own scene. */
  readonly scene: SceneName;
  /**
   * The place it draws, for its spoken name ("Illustration of Udaipur"). Never a hotel's name: a
   * drawing says nothing about how a hotel looks. Without it the picture is decoration.
   */
  readonly place?: string | undefined;
  /** Size, aspect and corners from the caller (`h-40 w-full rounded-xl`, `aspect-square`). */
  readonly className?: string | undefined;
}

/**
 * The drawing that stands in until AMPM has cleared a photograph: the kit's PhotoPlaceholder for the
 * DOM.
 *
 *   <PhotoPlaceholder scene={sceneFor(destination.name)} place={destination.name} className="h-56 w-full" />
 *   <PhotoPlaceholder scene="sangeet" className="aspect-square w-full rounded-xl" />
 */
export function PhotoPlaceholder({ scene, place, className }: PhotoPlaceholderProps) {
  return (
    <Artwork
      name={scene}
      label={place ? SITE_COPY.illustration(place) : undefined}
      className={cn("block", className)}
    />
  );
}
