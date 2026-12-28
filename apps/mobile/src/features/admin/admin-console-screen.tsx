import { use, type ReactNode } from "react";
import type { Href } from "expo-router";

import { useMe } from "@ampm/api-client";
import {
  Card,
  EmptyState,
  Grid,
  ListItem,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Text,
  uiCopy,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { hasAdminConsole } from "@/navigation/staff-areas";
import { TeamLookContext } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import { ApartFrame } from "./apart-frame";
import { settingsGroups, type SettingsPage } from "./settings-groups";
import { SettingsList, type SettingsListProps } from "./settings-list";

export interface AdminConsoleScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

interface SectionsProps {
  readonly linkTo: (href: Href) => PageLink;
  readonly pages: readonly SettingsPage[];
  readonly testID: string;
}

/** What a page reads as for a screen reader: its name, then its one line. */
function sectionLabel(section: SettingsPage): string {
  return `${section.label}: ${section.subtitle.charAt(0).toLowerCase()}${section.subtitle.slice(1)}`;
}

/** A phone's settings: the pages as rows on one night card, as More draws its links. */
function SectionList({ linkTo, pages, testID }: SectionsProps) {
  return (
    <Card padding="none" className="px-4 py-1" testID={testID}>
      {pages.map((section, index) => (
        <ListItem
          key={section.key}
          tone="plain"
          title={section.label}
          subtitle={section.subtitle}
          showChevron
          {...linkTo(section.href)}
          accessibilityLabel={sectionLabel(section)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`admin-section-${section.key}`}
        />
      ))}
    </Card>
  );
}

/** From 768: each page on its own night card, two across and three from 1024. */
function SectionGrid({ linkTo, pages, testID }: SectionsProps) {
  return (
    <Grid columns={{ md: 2, lg: 3 }} testID={testID}>
      {pages.map((section) => (
        <Card
          key={section.key}
          padding="lg"
          className="flex-1 gap-1"
          {...linkTo(section.href)}
          accessibilityLabel={sectionLabel(section)}
          testID={`admin-section-${section.key}`}
        >
          <Text weight="extrabold" className="text-lg">
            {section.label}
          </Text>
          <Text tone="muted" className="text-md">
            {section.subtitle}
          </Text>
        </Card>
      ))}
    </Grid>
  );
}

/** The pages: in the menu's groups in the team's new look; before it, one list and the developer's page apart. */
function SettingsPages({ groups }: SettingsListProps) {
  const linkTo = usePageLink();
  const isTablet = useLayoutAt("md");
  const isNewLook = use(TeamLookContext) !== null;
  if (isNewLook) return <SettingsList groups={groups} />;
  const Sections = isTablet ? SectionGrid : SectionList;
  const testID = isTablet ? "admin-sections-grid" : "admin-sections";
  return groups.map(({ label, pages, isApart }) => (
    <ApartFrame key={label ?? "all"} isApart={isApart}>
      <Sections linkTo={linkTo} pages={pages} testID={isApart ? `${testID}-apart` : testID} />
    </ApartFrame>
  ));
}

/**
 * The settings of whoever runs the platform (TW-90 to TW-96), as a list of pages. The open staff menu
 * lists the same pages, so this is where a phone, and a window whose menu is folded to icons, choose one:
 * rows on a phone, a grid of cards from 768. With the team's new menu they stand in its groups
 * (`SettingsList`). Someone signed out is asked to sign in, and anyone else who reaches it is told it isn't open to them,
 * rather than shown a list of pages that each refuse.
 *
 *   <AdminConsoleScreen tabBar={<AppTabBar />} />
 */
export function AdminConsoleScreen({ tabBar }: AdminConsoleScreenProps) {
  const isTablet = useLayoutAt("md");
  const goToSignIn = useGoToSignIn();
  const query = useMe();
  const me = query.data;
  const isClosed = me !== undefined && !hasAdminConsole(me);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Settings" subtitle="How AMPM runs, and who runs it" />}
    >
      {isClosed ? (
        <EmptyState icon="lock" {...uiCopy.queryError.notOpen} testID="admin-closed" />
      ) : query.isError && !me ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to see the settings" }}
        />
      ) : (
        <SettingsPages groups={settingsGroups(me, isTablet)} />
      )}
    </Screen>
  );
}
