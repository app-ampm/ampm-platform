import type { PagePressProps, PressTarget } from "./page-press.types";

export type { PageHref, PageLink, PagePressProps, PressTarget } from "./page-press.types";

/**
 * What a Pressable takes to open a page, or to do something else where there is no `href`. Native: the
 * press, and a role that says which of the two it is. A browser gets a real link with it
 * (page-press.web.ts), so a page opens in a new tab or has its address copied, while a plain press stays
 * the app's: the menu keeps its own way of moving (D-284).
 *
 *   <Pressable {...pagePress({ href: "/portal/plan", onPress: () => router.push("/portal/plan") })}>…</Pressable>
 */
export function pagePress({ href, onPress }: PressTarget): PagePressProps {
  return { accessibilityRole: href === undefined ? "button" : "link", onPress };
}
