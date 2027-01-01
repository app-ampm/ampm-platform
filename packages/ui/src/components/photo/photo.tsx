import { Image as ExpoImage } from "expo-image";
import { StyleSheet, View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import type { PhotoFadeName } from "../../lib/photo-fades";
import { PHOTO_FRAMES, type PhotoFrame, type PhotoName } from "../../lib/photos";
import { PhotoFade } from "./photo-fade";
import { photoFiles } from "./photo-files";

export interface PhotoProps extends Omit<ViewProps, "children"> {
  readonly name: PhotoName;
  /** What it shows, only where it says something the words around it don't. */
  readonly label?: string | undefined;
  /** Which part stays when the frame crops it; by default the part the photograph is about. */
  readonly frame?: PhotoFrame | undefined;
  /** Darkens it where words stand on it. */
  readonly fade?: PhotoFadeName | undefined;
  /** Size, corners and place: `h-52 w-full rounded`, `absolute inset-0`. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

/** Named, or skipped by screen readers: most pictures repeat what the words beside them say. */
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
 * One of the kit's own photographs: a place, a function, a page's opening. A picture that is loaded from the server is an
 * `Image`; a hotel, a vendor or a design without one is a `PhotoPanel`.
 *
 *   <Photo name={placePhoto(destination.name)} className="h-40 w-full rounded" />
 *   <Photo name="pavilion2" fade="foot" className="absolute inset-0" />
 */
export function Photo({
  name,
  label,
  frame = PHOTO_FRAMES[name],
  fade,
  className,
  testID = `photo-${name}`,
  ...rest
}: PhotoProps) {
  return (
    <View
      className={cn("overflow-hidden bg-surface-inset", className)}
      testID={testID}
      {...accessibilityOf(label)}
      {...rest}
    >
      <ExpoImage
        source={photoFiles[name]}
        // The photograph fills its frame. A style, not a class: on the web expo-image writes its style
        // straight onto the <img>, where a class name means nothing.
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={{ left: `${frame.left}%`, top: `${frame.top}%` }}
        alt=""
        accessibilityLabel=""
      />
      {fade ? <PhotoFade name={fade} /> : null}
    </View>
  );
}
