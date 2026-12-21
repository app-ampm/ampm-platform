import { useRouter, type Href } from "expo-router";

export interface AreaNavigation {
  /** Opens an area's top-level screen, or a page of it, from a tab, the menu or the top navigation. */
  readonly open: (href: Href) => void;
}

/**
 * Moving between areas: back down the stack to the area's screen when it is already there, otherwise
 * in place of the current screen. Switching areas never piles screens up, and detail screens opened
 * inside an area still go back to it.
 */
export function useAreaNavigation(): AreaNavigation {
  const router = useRouter();
  return { open: (href) => router.dismissTo(href) };
}
