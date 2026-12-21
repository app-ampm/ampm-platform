import type { ImageContentPosition } from "expo-image";
import type { ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import type { SceneName } from "../../lib/scenes";
import { Artwork } from "../artwork";

export interface PhotoPlaceholderProps extends Omit<ViewProps, "children"> {
  /** The drawing: `sceneFor(hotel.destination, hotel.id)`, or a function's own scene. */
  readonly scene: SceneName;
  /**
   * The place it draws, for its spoken name ("Illustration of Udaipur"). Never a hotel's name: a
   * drawing says nothing about how a hotel looks. Without it the picture is decoration.
   */
  readonly place?: string | undefined;
  readonly position?: ImageContentPosition | undefined;
  /** Size, aspect and radius: `h-40 w-full`, `aspect-video rounded-2xl`. Square corners by default. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * The drawing that stands in until AMPM has cleared a photograph. It is always the drawing of a place
 * or a function, never captioned with a hotel's name.
 *
 *   <PhotoPlaceholder scene={sceneFor(hotel.destination, hotel.id)} place={hotel.destination} className="h-40 w-full" />
 *   <PhotoPlaceholder scene="sangeet" className="h-12 w-14 rounded" />
 */
export function PhotoPlaceholder({ scene, place, className, ...rest }: PhotoPlaceholderProps) {
  return (
    <Artwork
      name={scene}
      label={place ? uiCopy.photo.illustration(place) : undefined}
      className={cn("relative", className)}
      {...rest}
    />
  );
}
