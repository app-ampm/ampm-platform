import { View } from "react-native";

import { spacingPx } from "@ampm/tokens";
import { Artwork, cn, Text, useBreakpoint } from "@ampm/ui";

import type { Countdown } from "./own-wedding.format";

/** A phone's palace fills this width; a wider window takes the drawing made for one. */
const WIDE_FROM = 560;

/**
 * Where the wide drawing is held, so that its palace stays whole in a narrow frame, and where the middle
 * dome then stands: 72% across, less this share of the drawing's height. Both are read off the drawing
 * (1440 by 620, its dome at 57.5%).
 */
const HELD_AT = "72%";
const DOME_BACK = 0.319;

/** How big the palace is and how far its foot runs under the names: the wide drawing's water starts lower. */
const PALACE_STYLES = {
  desk: "-bottom-20 h-112",
  phoneWide: "-bottom-10 h-72",
  phone: "-bottom-20 h-72",
} as const;

interface MoonProps {
  readonly count: Countdown | null;
  readonly isLarge: boolean;
}

/** The full moon, with the days left on it; bare when nothing is counted. */
function Moon({ count, isLarge }: MoonProps) {
  const word = isLarge ? "text-5xl" : "text-4xl";
  // iOS sets this face high in its line, so there the figure is let down by what it is high.
  const figure = isLarge ? "text-7xl ios:top-3" : "text-6xl ios:top-2";
  return (
    <View
      accessible={count !== null}
      accessibilityRole="text"
      accessibilityLabel={count ? `${count.big} ${count.line}` : undefined}
      aria-hidden={count === null}
      className={cn(
        "on-paper items-center justify-center rounded-full bg-surface",
        // The foot is kept clear: the palace's dome stands in front of it.
        isLarge ? "h-52 w-52 pb-10" : "h-36 w-36 pb-6",
      )}
      testID="wedding-moon"
    >
      {count ? (
        <>
          <Text
            variant="stat"
            className={count.isWord ? word : figure}
            // The moon keeps its size, so its words grow only as far as it holds them.
            maxFontSizeMultiplier={1.1}
          >
            {count.big}
          </Text>
          <Text
            variant="label"
            tone="primary"
            className={isLarge ? "text-lg" : undefined}
            maxFontSizeMultiplier={1.2}
          >
            {count.line}
          </Text>
        </>
      ) : null}
    </View>
  );
}

export interface PalaceMoonProps {
  readonly count: Countdown | null;
  /** `phone`: a palace 288 high. `desk`: 448. Its reflection runs on under the band of names. */
  readonly size: "phone" | "desk";
}

/**
 * The palace on the lake with the moon behind it, counting the days (Main, Portal-Home). It fills the
 * space it is given (320 high on a phone, 448 at a desk) down to the water, whose colour the band under it
 * carries on.
 *
 *   <View className="h-80"><PalaceMoon count={countdown(wedding, now)} size="phone" /></View>
 */
export function PalaceMoon({ count, size }: PalaceMoonProps) {
  const { width } = useBreakpoint();
  const isLarge = size === "desk";
  const isWide = isLarge || width >= WIDE_FROM;
  const moon = <Moon count={count} isLarge={isLarge} />;
  const palaceHeight = spacingPx[isLarge ? "112" : "72"];
  const moonRadius = spacingPx[isLarge ? "52" : "36"] / 2;
  // Absolute, all of it: the moon and the palace are one picture, laid over each other.
  return (
    <>
      <View
        className={cn("absolute", isLarge ? "top-4" : "top-6", !isWide && "inset-x-0 items-center")}
        // Behind the dome, wherever this width puts it.
        style={
          isWide
            ? { left: HELD_AT, marginLeft: -(palaceHeight * DOME_BACK + moonRadius) }
            : undefined
        }
      >
        {moon}
      </View>
      <Artwork
        name={isWide ? "wide-front" : "home-front"}
        position={isWide ? { left: HELD_AT, top: "50%" } : undefined}
        className={cn(
          "absolute inset-x-0",
          PALACE_STYLES[isLarge ? "desk" : isWide ? "phoneWide" : "phone"],
        )}
      />
    </>
  );
}
