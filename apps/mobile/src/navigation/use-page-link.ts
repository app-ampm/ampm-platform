import { useRouter, type Href } from "expo-router";

import type { PageLink } from "@ampm/ui";

/**
 * What a card, a row or a button takes to open a page: its address, so a browser can open it in a new
 * tab or copy it, and the plain press that opens it over this one. The menu, the tabs and the pages of an
 * area go through `useAreaNavigation` instead, which has a `link` of its own.
 *
 *   const link = usePageLink();
 *   <ListItem title="Your enquiries" {...link("/portal/requests")} />
 *   <Pressable {...pagePress(link("/portal/plan"))}>…</Pressable>
 */
export function usePageLink(): (href: Href) => PageLink {
  const router = useRouter();
  return (href) => ({ href, onPress: () => router.push(href) });
}
