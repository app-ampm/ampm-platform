import { View } from "react-native";

import { Artwork, Card, Grid, Row, Screen, ScreenHeader, Stack, Text, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { FactRows } from "@/components/fact-rows";
import { CourseCard } from "@/features/menus/course-card";
import { dishCount, dishesWords, styleName } from "@/features/menus/menu-look";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";

import { changeLines, comingWords, fromWords, servedOn } from "./family-menus.format";
import { MenuAnswers } from "./menu-answers";
import { EarlierVersions, StandingChip, type MenuVersionProps } from "./menu-parts";

/** What it is, over its courses. */
function DeskWords(props: MenuVersionProps) {
  const { menu, version, compared } = props;
  const changes = changeLines(compared);
  return (
    <Stack gap={3.5}>
      <ScreenHeader size="display" title={menu.title} subtitle={`${fromWords(version)}.`} />
      <Row gap={2.5} wrap>
        <EarlierVersions {...props} />
        <View>
          <StandingChip menu={menu} version={version} />
        </View>
      </Row>
      {version.summary ? <Text>{version.summary}</Text> : null}
      {changes.length > 0 ? (
        <Row gap={2.5} wrap>
          {changes.map((line, at) => (
            <Text key={line} {...(at === 0 ? { weight: "bold" } : {})} testID={`menu-change-${at}`}>
              {line}
            </Text>
          ))}
        </Row>
      ) : null}
    </Stack>
  );
}

/** The thali with what to know of the dinner, and the answer (Portal-Menu's card at the right). */
function DeskSide({ projectId, menu, version }: MenuVersionProps) {
  const coming = comingWords(menu.coming);
  return (
    <Card tone="paper" className="gap-4.5 rounded-3xl p-5" testID="menu-side">
      <Artwork name="thali" className="h-52 w-full rounded-2xl" />
      <FactRows
        items={[
          { key: "function", label: "What for", value: menu.function.name },
          { key: "day", label: "When", value: servedOn(menu.function) },
          { key: "style", label: "Served", value: styleName(menu.serviceStyle) },
          { key: "dishes", label: "On it", value: dishesWords(dishCount(version.courses)) },
          ...(coming ? [{ key: "coming", label: "For", value: coming }] : []),
        ]}
      />
      <MenuAnswers {...{ projectId, menu, version }} />
    </Card>
  );
}

/**
 * One menu at a desk (Portal-Menu): a card for each course, two across, and the answer beside them.
 *
 *   <DeskMenu {...{ projectId, menu, version, compared, onChoose, onBack, tabBar }} />
 */
export function DeskMenu(props: MenuVersionProps) {
  const { projectId, compared, onBack, tabBar } = props;
  const isBeside = useLayoutAt("lg");
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<BackLink label="Your menus" onPress={onBack} testID="family-menu-back" />}
      testID="family-menu"
    >
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <View className={isBeside ? "flex-row items-start gap-5.5" : "gap-4.5"}>
        <Stack gap={4.5} className={isBeside ? "min-w-0 flex-1" : undefined}>
          <DeskWords {...props} />
          <Grid columns={{ base: 1, md: 2, lg: 2, xl: 2 }} gap={4.5}>
            {compared.courses.map((course, at) => (
              <CourseCard key={course.name} course={course} testID={`course-${at}`} />
            ))}
          </Grid>
        </Stack>
        <View className={isBeside ? "w-96 shrink-0" : undefined}>
          <DeskSide {...props} />
        </View>
      </View>
    </Screen>
  );
}
