import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import type { PhotoFadeName } from "../../lib/photo-fades";
import type { PhotoFrame, PhotoName } from "../../lib/photos";
import { useBreakpoint } from "../../hooks/use-breakpoint";
import { Photo } from "./photo";
import { PhotoFade } from "./photo-fade";

export interface PhotoHeroProps extends Omit<ViewProps, "children"> {
  /** One of the kit's photographs, or a picture that fills its frame (a hotel's own, a wedding's). */
  readonly photo: PhotoName | { readonly picture: ReactNode };
  readonly frame?: PhotoFrame | undefined;
  /** By default `page` at a desk and `phone` on a phone. */
  readonly fade?: PhotoFadeName | undefined;
  /** Over the top of the picture: the way back, the menu. */
  readonly top?: ReactNode;
  /** The title and what belongs to it, on the dark foot of the fade. */
  readonly children: ReactNode;
  /** Height, corners and gutters: `min-h-112 rounded-lg p-8`. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * A photograph with words on it: they stand at its foot, where the fade is dark, and never on leaves or faces.
 *
 *   <PhotoHero photo="mandap" fade="home" className="min-h-112 p-8">
 *     <Text variant="display" accessibilityRole="header">Ananya and Kabir</Text>
 *   </PhotoHero>
 */
export function PhotoHero({
  photo,
  frame,
  fade,
  top,
  children,
  className,
  ...rest
}: PhotoHeroProps) {
  const { isPhone } = useBreakpoint();
  const name = fade ?? (isPhone ? "phone" : "page");
  return (
    <View className={cn("justify-between gap-16 overflow-hidden", className)} {...rest}>
      {/* Absolute, both of them: the picture and its fade lie behind the words. */}
      {typeof photo === "string" ? (
        <Photo name={photo} frame={frame} className="absolute inset-0" />
      ) : (
        <View className="absolute inset-0 bg-surface-inset">{photo.picture}</View>
      )}
      {/* A card's few words stand at its foot, so its left stays as light as the rest of it. */}
      <PhotoFade name={name} side={!isPhone && name !== "card"} />
      <View>{top}</View>
      <View>{children}</View>
    </View>
  );
}
