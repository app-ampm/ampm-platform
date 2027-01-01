import type { Href } from "expo-router";
import { use, type ReactNode } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { ScreenHeader, Stack } from "@ampm/ui";

import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";

import type { WeddingSection } from "./wedding-here";
import { WEDDING_PAGES } from "./wedding-pages";
import { WeddingTabs, type WeddingTabsProps } from "./wedding-tabs";
import { weddingDays, weddingHref } from "./weddings.format";

/** The wedding's pages as tabs, for whoever has the old menu, which does not list them. */
export function OldTabs(props: WeddingTabsProps) {
  return use(TeamLookContext) === null ? <WeddingTabs {...props} /> : null;
}

/** What the menu calls a page of a wedding: "Functions". */
export const sectionLabel = (section: WeddingSection): string =>
  WEDDING_PAGES.find(({ value }) => value === section)?.label ?? "Wedding";

const hrefOfSection = (section: WeddingSection, projectId: string): Href =>
  WEDDING_PAGES.find(({ value }) => value === section)?.hrefOf(projectId) ?? weddingHref(projectId);

export interface WeddingHeadProps {
  readonly wedding: WeddingProjectStaffView;
  /** The page this is, or that what shows is opened from. */
  readonly section: WeddingSection;
  /** The page's name where the menu's is shorter: "People and settings". */
  readonly title?: string | undefined;
  /** One thing's own page has its name here, "Sangeet", and the way back to the page it is on over it. */
  readonly record?: string | undefined;
  /** After the wedding's name: its days unless something else is said ("Saturday 13 February, 19:30 to 00:15"). */
  readonly line?: string | undefined;
  /** What can be done on the page: at most one gold button. A fragment, not a `Row`. */
  readonly actions?: ReactNode;
}

/**
 * The top of every page of a wedding but its first (AFuncsTeam, AFuncTeam): what the page is, whose wedding it is and
 * when, and what can be done there. Where the team's menu does not list the wedding's pages beside it, the wedding's
 * name leads back to it.
 *
 *   <WeddingHead wedding={wedding} section="functions" actions={<Button icon="plus">Add a function</Button>} />
 *   <WeddingHead wedding={wedding} section="functions" record={fn.name} line={functionSentence(fn)} />
 */
export function WeddingHead({ wedding, section, title, record, line, actions }: WeddingHeadProps) {
  const isListed = useIsListed(false);
  const isRecord = record !== undefined;
  const back = useBackTo(isRecord ? hrefOfSection(section, wedding.id) : weddingHref(wedding.id));
  return (
    <Stack gap={4}>
      <ScreenHeader
        title={record ?? title ?? sectionLabel(section)}
        subtitle={`${wedding.name}${isRecord ? ". " : ", "}${line ?? weddingDays(wedding)}`}
        onBack={isRecord || !isListed ? back : undefined}
        backLabel={isRecord ? sectionLabel(section) : wedding.name}
        actions={actions}
        testID="wedding-head"
      />
      <OldTabs wedding={wedding} section={section} />
    </Stack>
  );
}
