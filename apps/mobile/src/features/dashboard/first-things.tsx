import { View } from "react-native";

import { Button, Card, Columns, ListItem, Text, useLayoutAt, Photo } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import type { FirstThing } from "./team-home.format";

interface ThingCardProps {
  readonly thing: FirstThing;
  /** The one that comes before the others: in gold, as nothing else on the page is. */
  readonly isFirst: boolean;
  readonly hasArch: boolean;
}

function ThingCard({ thing, isFirst, hasArch }: ThingCardProps) {
  const link = usePageLink();
  const { key, over, title, detail, action, href } = thing;
  return (
    <Card
      tone={isFirst ? "gold" : "paper"}
      className="grow flex-row items-center gap-4 rounded-xl p-5 md:rounded-2xl md:px-6"
      testID={`home-first-${key}`}
    >
      <View className="min-w-0 flex-1 gap-1 self-stretch">
        <Text variant="label" tone={isFirst ? "primary" : "muted"}>
          {over}
        </Text>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <Text numberOfLines={3}>{detail}</Text>
        <View className="grow" />
        <Button
          variant={isFirst ? "ink" : "secondary"}
          {...link(href)}
          // "Answer Sana Qureshi" says it already; "See them" of a list needs its name.
          accessibilityLabel={title.startsWith(action) ? title : `${action}: ${title}`}
          className="mt-3"
          testID={`home-first-${key}-open`}
        >
          {action}
        </Button>
      </View>
      {hasArch ? (
        <Photo name="tree2" className="h-24 w-20 shrink-0 rounded md:h-36 md:w-32" />
      ) : null}
    </Card>
  );
}

/** The things after the first on a narrow window: a line each, on one card. */
function OtherThings({ things }: { readonly things: readonly FirstThing[] }) {
  const link = usePageLink();
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-1.5 md:px-6">
      {things.map(({ key, title, detail, href }, index) => (
        <ListItem
          key={key}
          tone="plain"
          title={title}
          titleLines={2}
          subtitle={detail}
          showChevron
          {...link(href)}
          accessibilityLabel={`${title}. ${detail}`}
          className={index === 0 ? "border-t-0" : ""}
          testID={`home-first-${key}`}
        />
      ))}
    </Card>
  );
}

export interface FirstThingsProps {
  readonly things: readonly FirstThing[];
  /** In a column of the page, one under another, rather than across it. */
  readonly isNarrow?: boolean | undefined;
}

/**
 * What comes first today: the one thing in gold with its button, and up to two more beside it, or in lines under it
 * where the window is narrow. Nothing when there is none.
 *
 *   <FirstThings things={firstThings(facts)} />
 */
export function FirstThings({ things, isNarrow = false }: FirstThingsProps) {
  const isWide = useLayoutAt("lg") && !isNarrow;
  const [first, ...others] = things;
  if (!first) return null;
  if (isWide) {
    return (
      <Columns gap={3.5} testID="home-first">
        {things.map((thing, index) => (
          <ThingCard
            key={thing.key}
            thing={thing}
            isFirst={index === 0}
            hasArch={others.length === 0}
          />
        ))}
      </Columns>
    );
  }
  return (
    <View className="grow gap-3.5" testID="home-first">
      <ThingCard thing={first} isFirst hasArch={!isNarrow} />
      {others.length > 0 ? <OtherThings things={others} /> : null}
    </View>
  );
}
