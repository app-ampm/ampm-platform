import { Image as ExpoImage, type ImageProps as ExpoImageProps } from "expo-image";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { motionMs } from "@ampm/tokens";

import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { cn } from "../../lib/cn";
import { Skeleton } from "../skeleton";

export interface ImageProps extends Omit<
  ExpoImageProps,
  "alt" | "accessibilityLabel" | "style" | "className"
> {
  /** What the picture shows; an empty string marks it decorative. Required (accessibility rules). */
  readonly alt: string;
  readonly radius?: "none" | "md" | "lg" | "full" | undefined;
  /** Size through classes on the frame: `h-40 w-full`, `h-12 w-12`. */
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

const RADIUS = {
  none: "rounded-none",
  md: "rounded-md",
  lg: "rounded-lg",
  full: "rounded-full",
} as const;

/** The surface a picture sits on while it loads, and stays on when it cannot load. */
const PHOTO_SURFACE = "bg-surface-inset";

type LoadState = "loading" | "loaded" | "failed";

/** Follows the picture from loading to loaded or failed; the caller's own handlers still run. */
function useLoadState(
  onLoad: ExpoImageProps["onLoad"],
  onError: ExpoImageProps["onError"],
  onLoadEnd: ExpoImageProps["onLoadEnd"],
) {
  const [state, setState] = useState<LoadState>("loading");
  const handleLoad: NonNullable<ExpoImageProps["onLoad"]> = (event) => {
    setState("loaded");
    onLoad?.(event);
  };
  const handleError: NonNullable<ExpoImageProps["onError"]> = (event) => {
    setState("failed");
    onError?.(event);
  };
  // Fires after either outcome; it only settles a load that reported neither.
  const handleLoadEnd = () => {
    setState((current) => (current === "loading" ? "loaded" : current));
    onLoadEnd?.();
  };
  return { state, handleLoad, handleError, handleLoadEnd };
}

/**
 * Named for screen readers, or hidden from them when the alt text is empty (decorative). On the web
 * expo-image writes the picture's alt from `accessibilityLabel` (`alt` reaches only its placeholder),
 * so a decorative picture passes an empty label too and gets `alt=""`, which screen readers skip
 * (an <img> with no alt is read out by its file name); aria-hidden hides its frame there as the two
 * native props do on iOS and Android.
 */
function imageAccessibility(alt: string) {
  return alt === ""
    ? {
        alt: "",
        accessibilityLabel: "",
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
        "aria-hidden": true,
      }
    : { alt, accessibilityLabel: alt, accessible: true };
}

/** A link AMPM signed for one person and a few minutes. */
const SIGNED = /[?&]sig=/u;

/** The file a signed link is to, which every next link to it names again. */
const SIGNED_FILE = /^[^?]*\?(?:.*&)?key=[^&]+/u;

/**
 * A picture behind a signed link is somebody's own, so it stays in memory and never lands in the phone's files. A phone
 * keeps it there under the file's name (D-467): the next link to it is another, and the picture is the same.
 */
function keptWhere(
  source: ExpoImageProps["source"],
): Partial<Pick<ExpoImageProps, "cachePolicy" | "source">> {
  const uri =
    typeof source === "object" && source !== null && "uri" in source ? source.uri : source;
  if (typeof uri !== "string" || !SIGNED.test(uri)) return {};
  const cacheKey = SIGNED_FILE.exec(uri)?.[0];
  const of = typeof source === "object" ? source : { uri };
  return { cachePolicy: "memory", ...(cacheKey && { source: { ...of, cacheKey } }) };
}

/**
 * The shared image (expo-image on every platform: caching, content fit, a fade in from the motion
 * tokens, instant under reduced motion). A skeleton fills the frame until the picture has
 * loaded; a picture that cannot load leaves the frame on that plain surface.
 *
 *   <Image source={{ uri }} alt="Lakeside pavilion at dusk" className="h-40 w-full" radius="lg" />
 */
export function Image({
  alt,
  radius = "md",
  className,
  testID,
  contentFit = "cover",
  onLoad,
  onError,
  onLoadEnd,
  ...rest
}: ImageProps) {
  const load = useLoadState(onLoad, onError, onLoadEnd);
  const reducedMotion = useReducedMotion();
  const failed = load.state === "failed";
  const kept = keptWhere(rest.source);
  return (
    <View
      className={cn("overflow-hidden", RADIUS[radius], failed && PHOTO_SURFACE, className)}
      testID={testID}
    >
      {load.state === "loading" ? (
        // Absolute: the placeholder covers the frame until the image reports it has loaded.
        <Skeleton
          className={cn("absolute inset-0", PHOTO_SURFACE, RADIUS[radius])}
          testID={testID ? `${testID}-skeleton` : undefined}
        />
      ) : null}
      <ExpoImage
        // The picture fills its frame. A style, not a class: on the web expo-image writes its style
        // straight onto the <img>, where a class name means nothing.
        style={StyleSheet.absoluteFill}
        contentFit={contentFit}
        transition={reducedMotion ? 0 : motionMs.base}
        {...imageAccessibility(alt)}
        onLoad={load.handleLoad}
        onError={load.handleError}
        onLoadEnd={load.handleLoadEnd}
        {...rest}
        {...kept}
        {...(rest.cachePolicy && { cachePolicy: rest.cachePolicy })}
      />
    </View>
  );
}
