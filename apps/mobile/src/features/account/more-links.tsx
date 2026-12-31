import { Linking } from "react-native";
import type { Href } from "expo-router";

import { Icon, ListItem, Text, type IconName } from "@ampm/ui";

import { useSignOut } from "@/navigation/sign-out";
import { usePageLink } from "@/navigation/use-page-link";

interface MoreLinkText {
  readonly title: string;
  readonly icon: IconName;
  /** What waits there: "3 new", "1 to answer". */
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

/** The end of a row of the Menu: what waits there. */
export const RowWaiting = ({ children }: { readonly children: string }) => (
  <Text className="text-md">{children}</Text>
);

/**
 * One page to open from the Menu (AmMore): its gold icon, its name and what waits there.
 *
 *   <MoreRow link={{ title: "Notifications", href: "/account/notifications", icon: "bell", waiting: "3 new" }} />
 */
export function MoreRow({ link }: { readonly link: MoreLink }) {
  const pageLink = usePageLink();
  const { title, icon, waiting, detail, url, href } = link;
  const end = waiting ?? detail;
  return (
    <ListItem
      tone="plain"
      title={title}
      leading={<Icon name={icon} tone="accent" />}
      showChevron
      trailing={end ? <RowWaiting>{end}</RowWaiting> : undefined}
      accessibilityRole="link"
      accessibilityLabel={[title, waiting, detail].filter(Boolean).join(", ")}
      {...(url === undefined ? pageLink(href) : { onPress: () => void Linking.openURL(url) })}
    />
  );
}

/** The way out, the last row of the Menu. */
export function SignOutRow() {
  return (
    <ListItem
      tone="plain"
      title="Sign out"
      leading={<Icon name="log-out" tone="accent" />}
      onPress={useSignOut()}
      testID="menu-sign-out"
    />
  );
}
