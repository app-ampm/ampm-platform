import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Screen, cn, type CardTone } from "@ampm/ui";

import { ClockOverPicture } from "./clock-over-picture";

/** How much of the picture shows above the sheet, which laps 32 over its foot. */
const PICTURE_HEIGHT = { md: "h-72", lg: "h-80" } as const;
type PictureHeight = keyof typeof PICTURE_HEIGHT | "own";

/** What the words stand on: paper, the night itself, or a function's own colour (App-Function). */
export type PictureSheet = Exclude<CardTone, "gold" | "figure" | "flat" | "internal">;

/** The scope that brings each sheet's fill, and makes the words on it readable. */
const SHEET_SCOPE: Readonly<Record<PictureSheet, string>> = {
  night: "",
  paper: "",
  ivory: "on-paper",
  peacock: "on-peacock",
  mehendi: "on-mehendi",
  haldi: "on-haldi",
  sangeet: "on-sangeet",
  wedding: "on-wedding",
};

export interface PicturePageProps {
  /** Fills the space behind the controls: give it `absolute inset-0`, or a height of its own with `height="own"`. */
  readonly picture: ReactNode;
  /**
   * `own` for a picture that is looked at rather than a backdrop: it has the height it brings, stands clear of the status
   * bar and of the sheet, and takes presses beside the controls.
   */
  readonly height?: PictureHeight | undefined;
  /** Over the picture, below the status bar: the round back button and what else belongs there. */
  readonly controls?: ReactNode;
  /** The sheet the page's words stand on. */
  readonly sheet: PictureSheet;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly tabBar?: ReactNode;
  readonly testID?: string | undefined;
}

type PictureTopProps = Pick<PicturePageProps, "picture" | "controls"> & {
  readonly height: PictureHeight;
};

/** The picture, run up under the status bar, with the controls standing below that bar. */
function PictureTop({ picture, height, controls }: PictureTopProps) {
  const insets = useSafeAreaInsets();
  if (height === "own")
    return (
      // The foot is what the sheet laps over, so that it hides nothing of the picture.
      <View className="bg-surface-elevated pb-8" style={{ paddingTop: insets.top }}>
        {picture}
        <View
          // Absolute: the controls stand on the picture, which takes every press beside them.
          className="absolute inset-x-0 px-4.5 pt-2"
          style={{ top: insets.top }}
          pointerEvents="box-none"
        >
          {controls}
        </View>
      </View>
    );
  return (
    // The status bar's height is the device's own measure.
    <View className="overflow-hidden md:rounded-t-3xl" style={{ paddingTop: insets.top }}>
      <ClockOverPicture />
      {picture}
      <View className={cn("px-4.5 pt-2", PICTURE_HEIGHT[height])}>{controls}</View>
    </View>
  );
}

type PictureWordsProps = Pick<PicturePageProps, "sheet" | "children" | "footer" | "tabBar">;

/** The sheet itself, lapping over the picture's foot and reaching the page's own. */
function PictureWords({ sheet, children, footer, tabBar }: PictureWordsProps) {
  const insets = useSafeAreaInsets();
  const reachesFoot = !footer && !tabBar;
  return (
    <View
      className={cn(
        "-mt-8 grow gap-4 rounded-t-3xl bg-surface px-4.5 pt-6",
        SHEET_SCOPE[sheet],
        // The tab bar lies over the page: the sheet runs on under it, so its colour reaches the foot.
        tabBar ? "pb-28" : "",
      )}
    >
      {children}
      {tabBar ? null : (
        <View className="h-7" style={reachesFoot ? { paddingBottom: insets.bottom } : undefined} />
      )}
    </View>
  );
}

/**
 * A phone page that opens on a picture: it runs up under the status bar, and the words stand on a sheet
 * with rounded shoulders that laps over its foot (App-Place, App-Hotel, App-Ended).
 *
 *   <PicturePage sheet="paper" picture={<Photo name="lake" className="absolute inset-0" />}>…</PicturePage>
 */
export function PicturePage({
  picture,
  height = "md",
  controls,
  sheet,
  children,
  footer,
  tabBar,
  testID,
}: PicturePageProps) {
  return (
    <Screen
      width="full"
      edges="bleed"
      footer={footer}
      footerTone={sheet === "paper" ? "cream" : "night"}
      tabBar={tabBar}
      contentClassName="grow gap-0 px-0 pb-0 pt-0"
      testID={testID}
    >
      <PictureTop picture={picture} height={height} controls={controls} />
      <PictureWords sheet={sheet} footer={footer} tabBar={tabBar}>
        {children}
      </PictureWords>
    </Screen>
  );
}
