import { View } from "react-native";

import { Artwork, Stack, Text } from "@ampm/ui";

export interface AfterHeroProps {
  readonly title: string;
  readonly line: string;
}

/**
 * What a desk's home opens with once the wedding is over (Portal-After): the couple's names on raani pink, under marigolds,
 * beside a peacock.
 *
 *   <AfterHero title="You did it, Ananya & Kabir" line="Three days and four functions." />
 */
export function AfterHero({ title, line }: AfterHeroProps) {
  return (
    <View className="on-sangeet overflow-hidden rounded-3xl bg-surface" testID="after-hero">
      <Artwork name="toran-wide" className="h-24 w-full" position={{ left: "50%", top: "0%" }} />
      <View className="flex-row items-center gap-8 px-11 pb-8">
        <Stack gap={3} className="min-w-0 flex-1">
          <Text variant="display" accessibilityRole="header" className="text-5xl lg:text-6xl">
            {title}
          </Text>
          <Text weight="medium" className="text-lg">
            {line}
          </Text>
        </Stack>
        <Artwork name="peacock" fit="contain" className="h-64 flex-1" />
      </View>
    </View>
  );
}
