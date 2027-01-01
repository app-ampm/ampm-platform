import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { WeddingProjectStaffView } from "@ampm/core";
import { Band, Button, PhotoHero, Text, useLayoutAt } from "@ampm/ui";

import { CoupleName } from "@/features/own-weddings/couple-name";
import { DaysToGo } from "@/features/own-weddings/days-to-go";
import { countdown } from "@/features/own-weddings/own-wedding.format";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";

import { whereWhenWho } from "./weddings.format";

/** The way back to the weddings, over the picture where the team's menu does not stand beside it. */
function BackOverPicture() {
  const insets = useSafeAreaInsets();
  const back = useBackTo("/weddings");
  return (
    // The status bar's height is the device's own measure.
    <View className="flex-row px-5 pt-2 md:px-6 lg:px-10" style={{ marginTop: insets.top }}>
      <Button
        variant="night"
        size="sm"
        icon="arrow-left"
        accessibilityLabel="Back to weddings"
        onPress={back}
      />
    </View>
  );
}

/**
 * The top of a wedding's first page (AWedding): the couple's names on the photograph, where, when and who runs it under
 * them, and the days left at the right. It reaches the page's edges, on a `Screen` of `width="bands"`.
 *
 *   <WeddingHero wedding={wedding} />
 */
export function WeddingHero({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const isWide = useLayoutAt("md");
  const isListed = useIsListed(false);
  return (
    <PhotoHero
      photo="mandap2"
      // On a phone it is short, so its words reach half way up: the darker fade there.
      fade={isWide ? "home" : "phone"}
      className="min-h-56 md:min-h-96 lg:min-h-112"
      top={isListed ? null : <BackOverPicture />}
      testID="wedding-hero"
    >
      <Band columnClassName="gap-2 pb-2 md:pb-6">
        <View className="flex-row items-end justify-between gap-4 md:gap-7.5">
          <CoupleName
            name={wedding.name}
            isOneLine
            className="min-w-0 flex-1 text-5xl md:text-6.5xl xl:text-7xl"
          />
          <DaysToGo count={countdown(wedding, new Date())} size={isWide ? "desk" : "phone"} />
        </View>
        <Text className="text-md md:text-base">{whereWhenWho(wedding)}</Text>
      </Band>
    </PhotoHero>
  );
}
