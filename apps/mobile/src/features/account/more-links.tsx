import { Linking } from "react-native";
import type { Href } from "expo-router";

import { Card, Icon, ListItem, Row, StatusChip, Text, type IconName } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

interface MoreLinkText {
  readonly title: string;
  readonly icon: IconName;
  /** What waits there, on gold: "3 new", "1 to answer". */
  readonly waiting?: string | undefined;
  /** A quiet fact at the end of the row: "until 5 Dec". */
  readonly detail?: string | undefined;
}

export type MoreLink = MoreLinkText &
  (
    | { readonly href: Href; readonly url?: undefined }
    /** A page of the public website, opened in the browser. */
    | { readonly url: string; readonly href?: undefined }
  );

function RowEnd({ link }: { readonly link: MoreLink }) {
  return (
    <Row gap={2} align="center">
      {link.waiting ? (
        <StatusChip label={link.waiting} tone="danger" size="sm" icon={null} />
      ) : null}
      {link.detail ? (
        <Text variant="bodySmall" tone="muted">
          {link.detail}
        </Text>
      ) : null}
    </Row>
  );
}

/**
 * A night card of pages to open (App-More, Team-More), each a row with its icon, what waits there and a
 * chevron.
 *
 *   <MoreLinks links={[{ title: "Notifications", href: "/account/notifications", icon: "bell", waiting: "3 new" }]} />
 */
export function MoreLinks({ links }: { readonly links: readonly MoreLink[] }) {
  const pageLink = usePageLink();
  if (links.length === 0) return null;
  return (
    <Card padding="none" className="rounded-xl px-4 py-1">
      {links.map((link) => (
        <ListItem
          key={link.title}
          tone="plain"
          title={link.title}
          leading={<Icon name={link.icon} />}
          showChevron
          trailing={link.waiting || link.detail ? <RowEnd link={link} /> : undefined}
          accessibilityRole="link"
          accessibilityLabel={[link.title, link.waiting, link.detail].filter(Boolean).join(", ")}
          {...(link.url === undefined
            ? pageLink(link.href)
            : { onPress: () => void Linking.openURL(link.url) })}
          className="gap-3.5 border-t-0 py-3.5"
        />
      ))}
    </Card>
  );
}
