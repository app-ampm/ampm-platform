import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ClientWeddingView } from "@ampm/core";
import { Band, PhotoHero, Row, Text, useLayoutAt } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";

import { CoupleName } from "./couple-name";
import { DaysToGo } from "./days-to-go";
import { countdown, weddingDates, weddingPlace } from "./own-wedding.format";

export interface WeddingHeroProps {
  readonly wedding: ClientWeddingView;
  /** Over the top of the photograph on a phone, one at each end: the account and the chat. */
  readonly children?: ReactNode;
}

/** "Raj Niwas Palace, Udaipur. 12 to 14 February 2027". */
const whereAndWhen = (wedding: ClientWeddingView): string =>
  [weddingPlace(wedding), weddingDates(wedding)].filter(Boolean).join(". ");

/** Which part of the mandap stays: its flowers over a phone, and the whole of it at a desk. */
const PHONE_FRAME = { left: 34, top: 50 } as const;
const DESK_FRAME = { left: 40, top: 40 } as const;

/**
 * The wedding at the top of its family's home (APortal): the couple's names at the foot of the mandap, where the
 * photograph runs out into the page, with the days left at the right and where and when under them. It reaches the
 * window's edges, on a `Screen` of `width="bands"`, and runs up under a phone's status bar.
 *
 *   <WeddingHero wedding={wedding}><AccountAvatar name={name} /><HomeChatButton /></WeddingHero>
 */
export function WeddingHero({ wedding, children }: WeddingHeroProps) {
  const insets = useSafeAreaInsets();
  const isWide = useLayoutAt("md");
  const place = <Text className="pt-1 text-md md:pt-6 lg:text-lg">{whereAndWhen(wedding)}</Text>;
  return (
    <PhotoHero
      photo="mandap"
      frame={isWide ? DESK_FRAME : PHONE_FRAME}
      fade="home"
      className="min-h-96 md:min-h-112 lg:min-h-160"
      top={
        isWide ? null : (
          // The status bar's height is the device's own measure.
          <View style={{ paddingTop: insets.top }}>
            <ClockOverPicture />
            <Row justify="between" align="start" className="px-5 pt-2">
              {children}
            </Row>
          </View>
        )
      }
      testID="wedding-hero"
    >
      <Band columnClassName="gap-0 pb-2 md:pb-10">
        <View className="flex-row items-end justify-between gap-4 md:gap-7.5">
          <View className="min-w-0 flex-1">
            <CoupleName name={wedding.name} className="md:text-6.5xl xl:text-7xl" />
            {isWide ? place : null}
          </View>
          <DaysToGo count={countdown(wedding, new Date())} size={isWide ? "desk" : "phone"} />
        </View>
        {isWide ? null : place}
      </Band>
    </PhotoHero>
  );
}
