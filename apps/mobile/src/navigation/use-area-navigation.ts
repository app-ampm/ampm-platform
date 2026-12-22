import { useRouter, type Href } from "expo-router";

import type { AreaNavigation } from "./use-area-navigation.types";

/**
 * Moving between areas on a phone or tablet: back down the stack to the area's screen when it is
 * already there, otherwise in place of the current screen. Switching areas never piles screens up, and
 * detail screens opened inside an area still go back to it. In a browser each press is a step instead
 * (use-area-navigation.web.ts).
 */
export function useAreaNavigation(): AreaNavigation {
  const router = useRouter();
  const open = (href: Href): void => router.dismissTo(href);
  return { open, link: (href) => ({ href, onPress: () => open(href) }) };
}
