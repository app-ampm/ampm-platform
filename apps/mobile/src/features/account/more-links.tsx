import { useRouter, type Href } from "expo-router";

import type { MeResponse } from "@ampm/core";
import { Badge, Card, Icon, ListItem, Text, type IconName } from "@ampm/ui";

import {
  ADMIN_CONSOLE,
  hasAdminConsole,
  otherStaffAreas,
  phoneAreasFor,
} from "@/navigation/staff-areas";

export interface MoreLink {
  readonly title: string;
  readonly href: Href;
  readonly icon: IconName;
  /** A count beside the title (the unread notices), spoken with it. */
  readonly badge?: number | undefined;
}

/** A row's spoken name: its title, and how many unread wait there when it has a count. */
function spokenLink(link: MoreLink): string {
  return link.badge ? `${link.title}, ${link.badge} unread` : link.title;
}

/**
 * A night card of pages to open, each a row with its icon and a chevron: More, on a phone and beside the
 * account on a desktop.
 *
 *   <MoreLinks links={[{ title: "Notifications", href: "/account/notifications", icon: "bell", badge: 3 }]} />
 */
export function MoreLinks({ links }: { readonly links: readonly MoreLink[] }) {
  const router = useRouter();
  return (
    <Card padding="none" className="px-4 py-1">
      {links.map((link) => (
        <ListItem
          key={link.title}
          tone="plain"
          title={link.title}
          leading={<Icon name={link.icon} />}
          showChevron
          trailing={link.badge ? <Badge count={link.badge} size="md" /> : undefined}
          accessibilityRole="link"
          accessibilityLabel={spokenLink(link)}
          onPress={() => router.push(link.href)}
          className="min-h-13 gap-3.5 border-t-0"
        />
      ))}
    </Card>
  );
}

/** "Hotels, Finance and reports aren't part of your role.", so a missing area is an answer, not a bug. */
function missingAreas(me: MeResponse): string | null {
  const labels = otherStaffAreas(me).map((area) => area.label);
  const last = labels.at(-1);
  if (last === undefined) return null;
  if (labels.length === 1) return `${last} isn't part of your role.`;
  return `${labels.slice(0, -1).join(", ")} and ${last} aren't part of your role.`;
}

/**
 * The team's areas a phone's tabs have no room for, then the admin pages for whoever runs the platform,
 * and the areas the role leaves out in one line.
 */
export function StaffAreaLinks({ me }: { readonly me: MeResponse }) {
  const areas = phoneAreasFor(me).inMore.map(({ label, href, icon }) => ({
    title: label,
    href,
    icon,
  }));
  const settings: MoreLink[] = hasAdminConsole(me)
    ? [{ title: "Settings", href: ADMIN_CONSOLE, icon: "settings" }]
    : [];
  const links = [...areas, ...settings];
  const missing = missingAreas(me);
  return (
    <>
      {links.length > 0 ? <MoreLinks links={links} /> : null}
      {missing ? (
        <Text variant="bodySmall" tone="muted">
          {missing}
        </Text>
      ) : null}
    </>
  );
}
