import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Screen, cn } from "@ampm/ui";

/** How much of the picture shows above the sheet, which laps 32 over its foot. */
const PICTURE_HEIGHT = { md: "h-72", lg: "h-80" } as const;

export interface PicturePageProps {
  /** Fills the space behind the controls: give it `absolute inset-0`. */
  readonly picture: ReactNode;
  readonly height?: keyof typeof PICTURE_HEIGHT | undefined;
  /** Over the picture, below the status bar: the round back button and what else belongs there. */
  readonly controls?: ReactNode;
  /** The sheet the page's words stand on. */
  readonly sheet: "paper" | "night";
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly tabBar?: ReactNode;
  readonly testID?: string | undefined;
}

type PictureTopProps = Pick<PicturePageProps, "picture" | "controls"> & {
  readonly height: keyof typeof PICTURE_HEIGHT;
};

/** The picture, run up under the status bar, with the controls standing below that bar. */
function PictureTop({ picture, height, controls }: PictureTopProps) {
  const insets = useSafeAreaInsets();
  return (
    // The status bar's height is the device's own measure.
    <View className="overflow-hidden md:rounded-t-3xl" style={{ paddingTop: insets.top }}>
      {picture}
      <View className={cn("px-4.5 pt-2", PICTURE_HEIGHT[height])}>{controls}</View>
    </View>
  );
}

/**
 * A phone page that opens on a picture: it runs up under the status bar, and the words stand on a sheet
 * with rounded shoulders that laps over its foot (App-Place, App-Hotel, App-Ended).
 *
 *   <PicturePage sheet="paper" picture={<Artwork name="lake" className="absolute inset-0" />}>…</PicturePage>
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
  const insets = useSafeAreaInsets();
  const reachesFoot = !footer && !tabBar;
  return (
    <Screen
      width="full"
      edges="bleed"
      footer={footer}
      footerTone={sheet === "paper" ? "cream" : "night"}
      tabBar={tabBar}
      contentClassName={cn("grow gap-0 px-0 pt-0", !tabBar && "pb-0")}
      testID={testID}
    >
      <PictureTop picture={picture} height={height} controls={controls} />
      <View
        className={cn(
          "-mt-8 grow gap-4 rounded-t-3xl bg-surface px-4.5 pt-6",
          sheet === "paper" && "on-paper",
        )}
      >
        {children}
        {tabBar ? null : (
          <View
            className="h-7"
            style={reachesFoot ? { paddingBottom: insets.bottom } : undefined}
          />
        )}
      </View>
    </Screen>
  );
}
