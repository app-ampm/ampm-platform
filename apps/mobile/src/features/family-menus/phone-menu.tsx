import { Artwork, Card, Row, Screen, ScreenHeader, Stack, Text } from "@ampm/ui";

import { CourseDishes } from "@/features/menus/course-dishes";
import { dishCount, dishesWords, functionWords } from "@/features/menus/menu-look";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";

import { changeLines, comingWords, fromWords } from "./family-menus.format";
import { MenuAnswers } from "./menu-answers";
import { EarlierVersions, StandingChip, type MenuVersionProps } from "./menu-parts";

/** The thali, and beside it what this version changes, or what it is of (App-Menu). */
function PhoneIntro({ menu, version, compared }: MenuVersionProps) {
  const [first = dishesWords(dishCount(version.courses)), ...rest] = changeLines(compared);
  const about = [functionWords(menu.function), comingWords(menu.coming)].filter(Boolean).join(". ");
  return (
    <Row gap={3.5} align="start">
      <Artwork name="thali" className="h-28 w-28 shrink-0 rounded-xl" />
      <Stack gap={1} className="min-w-0 flex-1">
        <Text weight="bold" testID="menu-change-0">
          {first}
        </Text>
        {rest.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
        <Text tone="muted">{`${about}.`}</Text>
      </Stack>
    </Row>
  );
}

/**
 * One menu on a phone (App-Menu): what changed beside the thali, every course on one sheet of paper, and the answer
 * under it.
 *
 *   <PhoneMenu {...{ projectId, menu, version, compared, onChoose, onBack, tabBar }} />
 */
export function PhoneMenu(props: MenuVersionProps) {
  const { projectId, menu, version, compared, onBack, tabBar } = props;
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={menu.title}
          subtitle={fromWords(version)}
          onBack={onBack}
          backLabel="Back to your menus"
        />
      }
      testID="family-menu"
    >
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <EarlierVersions {...props} />
      <PhoneIntro {...props} />
      <Row>
        <StandingChip menu={menu} version={version} />
      </Row>
      {version.summary ? <Text>{version.summary}</Text> : null}
      <Card tone="paper" className="gap-4.5 rounded-3xl p-5" testID="menu-paper">
        {compared.courses.map((course, at) => (
          <Stack key={course.name} gap={2} testID={`course-${at}`}>
            <Text variant="heading" accessibilityRole="header" className="text-xl">
              {course.name}
            </Text>
            <CourseDishes dishes={course.dishes} testID={`course-${at}`} />
          </Stack>
        ))}
      </Card>
      <MenuAnswers {...{ projectId, menu, version }} />
    </Screen>
  );
}
