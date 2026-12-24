import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ClientWeddingView } from "@ampm/core";
import { Artwork, Row, Text } from "@ampm/ui";

import { countdown, weddingDates, weddingPlace } from "./own-wedding.format";
import { PalaceMoon } from "./palace-moon";

export interface PhoneWeddingHeroProps {
  readonly wedding: ClientWeddingView;
  /** Over the sky, one at each end: the account and the chat. */
  readonly children?: ReactNode;
}

/** "Raj Niwas Palace, Udaipur · 12–14 Feb 2027". */
const whereAndWhen = (wedding: ClientWeddingView, joiner: string): string =>
  [weddingPlace(wedding), weddingDates(wedding)].filter(Boolean).join(joiner);

/**
 * The wedding at the top of a phone's home (Main): the palace on the lake, the days left on the moon, the
 * couple's names on the water. It runs up under the status bar.
 *
 *   <PhoneWeddingHero wedding={wedding}><AccountButton /><ChatButton /></PhoneWeddingHero>
 */
export function PhoneWeddingHero({ wedding, children }: PhoneWeddingHeroProps) {
  const insets = useSafeAreaInsets();
  return (
    // The status bar's height is the device's own measure.
    <View className="overflow-hidden" style={{ paddingTop: insets.top }} testID="wedding-hero">
      {/* Absolute: the sky lies behind everything, up to the top of the screen. */}
      <Artwork name="sky-wide" className="absolute inset-x-0 top-0 h-72" />
      <View className="h-80 overflow-hidden">
        <PalaceMoon count={countdown(wedding, new Date())} size="phone" />
        <Row justify="between" align="start" className="px-4.5 pt-2">
          {children}
        </Row>
      </View>
      {/* The names stand on the water, clear of the palace however many lines they take. */}
      <View className="on-peacock bg-surface px-4.5 pb-9">
        <View className="-mt-4 items-center gap-1">
          <Text variant="display" accessibilityRole="header" align="center">
            {wedding.name}
          </Text>
          <Text weight="semibold" align="center" className="text-md">
            {whereAndWhen(wedding, " · ")}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * The same at a desk (Portal-Home): a card with the palace, and the names and the place on the water
 * across its foot.
 */
export function DeskWeddingHero({ wedding }: { readonly wedding: ClientWeddingView }) {
  return (
    <View className="grow overflow-hidden rounded-3xl bg-surface-elevated" testID="wedding-hero">
      <View className="min-h-112 grow overflow-hidden">
        {/* Absolute: the sky behind the moon and the palace. */}
        <Artwork name="sky-wide" className="absolute inset-0" />
        <PalaceMoon count={countdown(wedding, new Date())} size="desk" />
      </View>
      <View className="on-peacock flex-row flex-wrap items-end justify-between gap-x-6 gap-y-1 bg-surface px-8 pb-7 pt-4">
        <Text variant="display" accessibilityRole="header" className="text-5xl lg:text-5.5xl">
          {wedding.name}
        </Text>
        <Text weight="semibold" className="text-lg">
          {whereAndWhen(wedding, ", ")}
        </Text>
      </View>
    </View>
  );
}
