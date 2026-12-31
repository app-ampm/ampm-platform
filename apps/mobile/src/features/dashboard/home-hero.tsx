import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactNode } from "react";
import { View } from "react-native";

import { Band, PhotoHero, Row, Text, useLayoutAt } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";

/** The tree at the right and the palace beside it, above the words. */
const FRAME = { left: 50, top: 58 } as const;

export interface HomeHeroProps {
  /** "Good morning, Eva". */
  readonly title: string;
  /** The day, and how much of it is theirs. */
  readonly line: string;
  /** Over the picture's top, at the right: the way to a new lead. */
  readonly action: ReactNode;
  /** At the right of the greeting at a desk: the next function. */
  readonly children?: ReactNode;
}

/**
 * The top of the team's home (ADashboard): the day and the greeting at the foot of the photograph, where it runs out into
 * the page. It reaches the edges, on a `Screen` of `width="bands"`.
 *
 *   <HomeHero title="Good morning, Eva" line="Tuesday 29 December." action={<NewLeadButton … />} />
 */
export function HomeHero({ title, line, action, children }: HomeHeroProps) {
  const insets = useSafeAreaInsets();
  const isWide = useLayoutAt("lg");
  return (
    <PhotoHero
      photo="tree2"
      frame={FRAME}
      className="min-h-72 gap-6 lg:min-h-96"
      top={
        // The status bar's height is the device's own measure.
        <View style={{ paddingTop: insets.top }}>
          <ClockOverPicture />
          <Band columnClassName="pt-3.5 lg:pt-6">
            <Row justify="end">{action}</Row>
          </Band>
        </View>
      }
      testID="home-hero"
    >
      <Band columnClassName="pb-3.5 md:pb-6 lg:pb-7.5">
        <Row justify="between" align="end" gap={8}>
          <View className="min-w-0 flex-1 gap-1 lg:gap-2">
            <Text className="text-md lg:text-base">{line}</Text>
            <Text variant="display" className="text-5xl md:text-6xl lg:text-6.5xl">
              {title}
            </Text>
          </View>
          {isWide ? children : null}
        </Row>
      </Band>
    </PhotoHero>
  );
}
