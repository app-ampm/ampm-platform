import { Image as ExpoImage, type ImageContentFit, type ImageContentPosition } from "expo-image";
import { StyleSheet, View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import type { ArtName } from "../../lib/scenes";
import { art } from "./art";

export interface ArtworkProps extends Omit<ViewProps, "children"> {
  readonly name: ArtName;
  /** What it shows, only where the drawing says something the words around it don't. */
  readonly label?: string | undefined;
  /** `cover` (default) fills the frame; `contain` keeps the whole drawing (the peacock, a feather). */
  readonly fit?: Extract<ImageContentFit, "cover" | "contain"> | undefined;
  /** Which part stays when the frame crops the drawing: `{ left: "50%", top: "60%" }`. */
  readonly position?: ImageContentPosition | undefined;
  /** Size, corners and place: `h-52 w-full rounded-xl`. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

/** Named, or skipped by screen readers: most drawings decorate what the words already say. */
function accessibilityOf(label: string | undefined) {
  return label
    ? {
        accessible: true,
        accessibilityRole: "image" as const,
        accessibilityLabel: label,
      }
    : {
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
        "aria-hidden": true,
      };
}

/**
 * One of Festival Night's drawings, bundled with the app. A picture that is loaded from a server is an
 * `Image`; a hotel's or a destination's stand-in is a `PhotoPlaceholder`; a picture in the arch is an
 * `ArchImage`.
 *
 *   <Artwork name="home-front" position={{ left: "50%", top: "60%" }} className="h-72 w-full" />
 *   <Artwork name="peacock" fit="contain" className="h-52 w-full" />
 */
export function Artwork({
  name,
  label,
  fit = "cover",
  position = "center",
  className,
  testID = `artwork-${name}`,
  ...rest
}: ArtworkProps) {
  return (
    <View
      className={cn("overflow-hidden", className)}
      testID={testID}
      {...accessibilityOf(label)}
      {...rest}
    >
      <ExpoImage
        source={art[name]}
        // The drawing fills its frame. A style, not a class: on the web expo-image writes its style
        // straight onto the <img>, where a class name means nothing.
        style={StyleSheet.absoluteFill}
        contentFit={fit}
        contentPosition={position}
        alt=""
        accessibilityLabel=""
      />
    </View>
  );
}
