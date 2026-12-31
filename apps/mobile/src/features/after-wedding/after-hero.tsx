import { PhotoHero, Stack, Text } from "@ampm/ui";

export interface AfterHeroProps {
  readonly title: string;
  readonly line: string;
}

/**
 * What a desk's home opens with once the wedding is over: the couple's names and what it was, at the foot of the lake at
 * dusk.
 *
 *   <AfterHero title="You did it, Ananya & Kabir" line="Three days and four functions." />
 */
export function AfterHero({ title, line }: AfterHeroProps) {
  return (
    <PhotoHero
      photo="lake"
      fade="home"
      className="min-h-96 rounded-lg p-8 lg:p-11"
      testID="after-hero"
    >
      <Stack gap={3}>
        <Text variant="display" accessibilityRole="header" className="text-5xl lg:text-6xl">
          {title}
        </Text>
        <Text className="text-lg">{line}</Text>
      </Stack>
    </PhotoHero>
  );
}
