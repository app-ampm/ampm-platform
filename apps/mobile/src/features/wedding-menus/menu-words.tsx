import type { MenuVersion } from "@ampm/core";
import { Artwork, Card, cn, Stack, StatusChip, Text } from "@ampm/ui";

import type { ComparedVersion } from "@/features/menus/compared-version";
import { dishCount, dishesWords, functionWords } from "@/features/menus/menu-look";
import { TitleWithChip } from "@/features/shown-versions/title-with-chip";
import { VersionTabs } from "@/features/shown-versions/version-tabs";
import { fixedNote, versionChip, versionStanding } from "@/features/shown-versions/version.format";

import { MenuButtons, type MenuButtonsProps } from "./menu-buttons";
import { changesLine, menuChip } from "./menus.format";

export interface MenuWordsProps extends MenuButtonsProps {
  /** The version's dishes beside those of the one before it; null while there is no version. */
  readonly compared: ComparedVersion | null;
  readonly onChoose: (versionId: string) => void;
  readonly className?: string | undefined;
}

function MenuTitle({ menu, version }: Pick<MenuWordsProps, "menu" | "version">) {
  const now = new Date();
  const { status, title } = menu;
  const chip =
    version && status !== "closed"
      ? versionChip(version, now)
      : menuChip({ status, current: null }, now);
  return (
    <Stack gap={1.5}>
      <TitleWithChip title={title} chip={<StatusChip {...chip} testID="menu-status" />} isHeading />
      <Text tone="muted">{functionWords(menu.function)}</Text>
    </Stack>
  );
}

interface VersionLinesProps extends Pick<MenuWordsProps, "menu" | "compared" | "onChoose"> {
  readonly version: MenuVersion;
}

/** Which version it is, where it stands with the family, what they said, and what it changes. */
function VersionLines({ menu, version, compared, onChoose }: VersionLinesProps) {
  const { summary, answer, courses } = version;
  const fixed = fixedNote(version);
  const changes = compared ? changesLine(compared) : null;
  return (
    <>
      <VersionTabs versions={menu.versions} version={version} onChoose={onChoose} />
      <Text tone="muted" testID="menu-standing">
        {versionStanding(version, new Date())}
      </Text>
      {answer?.comment ? <Text className="text-lg">{`“${answer.comment}”`}</Text> : null}
      {courses.length > 0 ? (
        <Text weight="bold" testID="menu-size">
          {dishesWords(dishCount(courses))}
        </Text>
      ) : null}
      {summary ? <Text testID="menu-summary-shown">{summary}</Text> : null}
      {changes ? <Text testID="menu-changes">{changes}</Text> : null}
      {fixed ? <Text tone="muted">{fixed}</Text> : null}
    </>
  );
}

/**
 * Beside a menu's courses (Portal-Menu's card): what it is called and for, the version that is looked at in words, and
 * what comes next.
 *
 *   <MenuWords {...{ menu, version, compared, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function MenuWords(props: MenuWordsProps) {
  const { menu, version, compared, rights, onChoose, className } = props;
  return (
    <Card padding="none" className={cn("md:rounded-3xl", className)} testID="menu">
      <Artwork name="thali" className="h-36 w-full" />
      <Stack gap={3.5} className="p-4.5 md:p-7">
        <MenuTitle menu={menu} version={version} />
        {version ? (
          <VersionLines {...{ menu, version, compared, onChoose }} />
        ) : (
          <Text tone="muted">
            {rights.canStart
              ? "Nobody has written it yet. Start the first version, then add its courses."
              : "Nobody has written it yet."}
          </Text>
        )}
        <MenuButtons {...props} />
      </Stack>
    </Card>
  );
}
