import type { ImageContentPosition, ImageSource } from "expo-image";
import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import type { SceneName } from "../../lib/scenes";
import { Artwork } from "../artwork";
import { Image } from "../image";
import { ArchFrame } from "./arch-frame";
import type { ArchBehind, ArchEdge } from "./arch-image.styles";

interface ArchPicture {
  /** The drawing that stands in for a photograph. */
  readonly scene: SceneName;
  /** A photograph AMPM may show; it takes the drawing's place. */
  readonly source?: ImageSource | undefined;
  /** What the photograph shows. */
  readonly alt?: string | undefined;
}

export interface ArchImageProps extends ArchPicture, Omit<ViewProps, "children"> {
  readonly width: number;
  readonly height: number;
  /** The 3px edge: gold on midnight, pearl on a colour, none (default) inside a small row. */
  readonly edge?: ArchEdge | "none" | undefined;
  /** What the arch stands on: the page or a coloured card (default), a night card, an inner row. */
  readonly behind?: ArchBehind | undefined;
  /** The place, for the drawing's spoken name ("Illustration of Udaipur"). Without it, decoration. */
  readonly place?: string | undefined;
  readonly position?: ImageContentPosition | undefined;
  readonly testID?: string | undefined;
}

/**
 * A picture inside the arch: a hotel, a function, a day. The size is a number, because the outline is
 * drawn for it. A small filled arch beside a function's name is a `FunctionMark`.
 *
 *   <ArchImage scene="garden" width={170} height={184} edge="gold" />
 *   <ArchImage scene={sceneFor(hotel.destination, hotel.id)} place={hotel.destination} width={106} height={116} edge="gold" />
 */
export function ArchImage({
  scene,
  source,
  alt = "",
  width,
  height,
  edge = "none",
  behind = "surface",
  place,
  position,
  ...rest
}: ArchImageProps) {
  return (
    <View {...rest}>
      <ArchFrame width={width} height={height} edge={edge} behind={behind}>
        {source ? (
          <Image source={source} alt={alt} radius="none" className="h-full w-full" />
        ) : (
          <Artwork
            name={scene}
            label={place ? uiCopy.photo.illustration(place) : undefined}
            position={position}
            className="h-full w-full"
          />
        )}
      </ArchFrame>
    </View>
  );
}
