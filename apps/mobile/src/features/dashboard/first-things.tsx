import { View } from "react-native";

import { Button, Card, cn, Columns, ListItem, Text, useLayoutAt } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import type { FirstThing } from "./team-home.format";

interface ThingCardProps {
  readonly thing: FirstThing;
  /** The one that comes before the others: on ivory, as nothing else on the page is. */
  readonly isFirst: boolean;
}

function ThingCard({ thing, isFirst }: ThingCardProps) {
  const link = usePageLink();
  const { key, over, title, detail, action, href } = thing;
  return (
    <Card
      tone={isFirst ? "ivory" : "paper"}
      padding="none"
      className="grow gap-1.5 p-5 md:px-8 md:py-7"
      testID={`home-first-${key}`}
    >
      <Text variant="label" tone={isFirst ? "primary" : "muted"}>
        {over}
      </Text>
      <Text
        variant="heading"
        accessibilityRole="header"
        className={cn(isFirst && "font-display-semibold")}
      >
        {title}
      </Text>
      <Text numberOfLines={3} className="text-md">
        {detail}
      </Text>
      <View className="grow" />
      <Button
        variant={isFirst ? "ink" : "secondary"}
        {...link(href)}
        // "Answer Sana Qureshi" says it already; "See them" of a list needs its name.
        accessibilityLabel={title.startsWith(action) ? title : `${action}: ${title}`}
        className="mt-3 self-start"
        testID={`home-first-${key}-open`}
      >
        {action}
      </Button>
    </Card>
  );
}

/** The things after the first on a narrow window: a line each. */
function OtherThings({ things }: { readonly things: readonly FirstThing[] }) {
  const link = usePageLink();
  return (
    <RowList>
      {things.map(({ key, title, detail, href }) => (
        <ListItem
          key={key}
          tone="plain"
          title={title}
          titleLines={2}
          subtitle={detail}
          showChevron
          {...link(href)}
          accessibilityLabel={`${title}. ${detail}`}
          testID={`home-first-${key}`}
        />
      ))}
    </RowList>
  );
}

export interface FirstThingsProps {
  readonly things: readonly FirstThing[];
  /** In a column of the page, one under another, rather than across it. */
  readonly isNarrow?: boolean | undefined;
}

/**
 * What comes first today: the one thing on ivory with its button, and up to two more beside it, or in lines under it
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
      <Columns gap={6} testID="home-first">
        {things.map((thing, index) => (
          <ThingCard key={thing.key} thing={thing} isFirst={index === 0} />
        ))}
      </Columns>
    );
  }
  return (
    <View className="gap-3" testID="home-first">
      <ThingCard thing={first} isFirst />
      {others.length > 0 ? <OtherThings things={others} /> : null}
    </View>
  );
}
