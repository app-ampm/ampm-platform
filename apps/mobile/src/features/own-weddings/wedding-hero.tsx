import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ClientWeddingView } from "@ampm/core";
import { PhotoHero, Row, Text } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";

import { CoupleName } from "./couple-name";
import { DaysToGo } from "./days-to-go";
import { countdown, weddingDates, weddingPlace } from "./own-wedding.format";

export interface PhoneWeddingHeroProps {
  readonly wedding: ClientWeddingView;
  /** Over the top of the photograph, one at each end: the account and the chat. */
  readonly children?: ReactNode;
}

/** "Raj Niwas Palace, Udaipur. 12 to 14 Feb 2027". */
const whereAndWhen = (wedding: ClientWeddingView): string =>
  [weddingPlace(wedding), weddingDates(wedding)].filter(Boolean).join(". ");

/** Which part of the mandap stays: its flowers over a phone, and the whole of it at a desk. */
const PHONE_FRAME = { left: 34, top: 50 } as const;
const DESK_FRAME = { left: 40, top: 40 } as const;

/**
 * The wedding at the top of a phone's home (AmPortal): the couple's names and the days left at the foot of the mandap,
 * where the photograph runs out into the page. It runs up under the status bar.
 *
 *   <PhoneWeddingHero wedding={wedding}><AccountButton /><ChatButton /></PhoneWeddingHero>
 */
export function PhoneWeddingHero({ wedding, children }: PhoneWeddingHeroProps) {
  const insets = useSafeAreaInsets();
  return (
    <PhotoHero
      photo="mandap"
      frame={PHONE_FRAME}
      fade="home"
      className="min-h-96 px-5 pb-2"
      // The status bar's height is the device's own measure.
      style={{ paddingTop: insets.top }}
      top={
        <>
          <ClockOverPicture />
          <Row justify="between" align="start" className="pt-2">
            {children}
          </Row>
        </>
      }
      testID="wedding-hero"
    >
      <View className="flex-row items-end justify-between gap-4">
        <CoupleName name={wedding.name} className="min-w-0 flex-1 text-5.5xl" />
        <DaysToGo count={countdown(wedding, new Date())} size="phone" />
      </View>
      <Text className="pt-1 text-md">{whereAndWhen(wedding)}</Text>
    </PhotoHero>
  );
}

/** The same at a desk (APortal): the names large at the left, the place and the days under them, the figure at the right. */
export function DeskWeddingHero({ wedding }: { readonly wedding: ClientWeddingView }) {
  return (
    <PhotoHero
      photo="mandap"
      frame={DESK_FRAME}
      fade="home"
      className="min-h-112 grow rounded-lg p-8"
      testID="wedding-hero"
    >
      <View className="flex-row items-end justify-between gap-6">
        <View className="min-w-0 flex-1 gap-2">
          <CoupleName name={wedding.name} className="text-6xl lg:text-6.5xl" />
          <Text className="text-lg">{whereAndWhen(wedding)}</Text>
        </View>
        <DaysToGo count={countdown(wedding, new Date())} size="desk" />
      </View>
    </PhotoHero>
  );
}
