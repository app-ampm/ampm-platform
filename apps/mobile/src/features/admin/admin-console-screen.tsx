import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";

import { useMe } from "@ampm/api-client";
import {
  Card,
  EmptyState,
  Grid,
  ListItem,
  Screen,
  ScreenHeader,
  Text,
  uiCopy,
  useLayoutAt,
} from "@ampm/ui";

import { hasAdminConsole } from "@/navigation/staff-areas";

import { ADMIN_SECTIONS, type AdminSection } from "./admin-sections";

export interface AdminConsoleScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

interface SectionsProps {
  readonly onOpen: (href: Href) => void;
}

/** What a page reads as for a screen reader: its name, then its one line. */
function sectionLabel(section: AdminSection): string {
  return `${section.label}: ${section.subtitle.charAt(0).toLowerCase()}${section.subtitle.slice(1)}`;
}

/** A phone's settings: the pages as rows on one night card, as More draws its links. */
function SectionList({ onOpen }: SectionsProps) {
  return (
    <Card padding="none" className="px-4 py-1" testID="admin-sections">
      {ADMIN_SECTIONS.map((section, index) => (
        <ListItem
          key={section.key}
          tone="plain"
          title={section.label}
          subtitle={section.subtitle}
          showChevron
          onPress={() => onOpen(section.href)}
          accessibilityLabel={sectionLabel(section)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`admin-section-${section.key}`}
        />
      ))}
    </Card>
  );
}

/** From 768: each page on its own night card, two across and three from 1024. */
function SectionGrid({ onOpen }: SectionsProps) {
  return (
    <Grid columns={{ md: 2, lg: 3 }} testID="admin-sections-grid">
      {ADMIN_SECTIONS.map((section) => (
        <Card
          key={section.key}
          padding="lg"
          className="flex-1 gap-1"
          onPress={() => onOpen(section.href)}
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

/**
 * The settings of whoever runs the platform (TW-90 to TW-96), as a list of pages. The open staff menu
 * lists the same pages, so this is where a phone, and a window whose menu is folded to icons, choose one:
 * rows on a phone, a grid of cards from 768. Anyone else who reaches it is told it isn't open to them,
 * rather than shown twelve pages that each refuse.
 *
 *   <AdminConsoleScreen tabBar={<AppTabBar />} />
 */
export function AdminConsoleScreen({ tabBar }: AdminConsoleScreenProps) {
  const router = useRouter();
  const isTablet = useLayoutAt("md");
  const me = useMe().data;
  const isClosed = me !== undefined && !hasAdminConsole(me);
  const open = (href: Href): void => router.push(href);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Settings" subtitle="How AMPM runs, and who runs it" />}
    >
      {isClosed ? (
        <EmptyState icon="lock" {...uiCopy.queryError.notOpen} testID="admin-closed" />
      ) : isTablet ? (
        <SectionGrid onOpen={open} />
      ) : (
        <SectionList onOpen={open} />
      )}
    </Screen>
  );
}
