import { useRouter, type Href } from "expo-router";

import type { AreaNavigation } from "./use-area-navigation.types";

/**
 * In a browser every press is a step of its history, so its Back button returns to the page the area
 * was opened from, as it was left, and never out of AMPM. An area that lies beneath comes up again as
 * it was instead of opening twice; `KeptScreen` lets go of the pages that end up deep under.
 *
 *   const { open } = useAreaNavigation();
 *   <NavRail items={items} onSelect={(key) => open(hrefOf(key))} />
 */
export function useAreaNavigation(): AreaNavigation {
  const router = useRouter();
  const open = (href: Href): void => router.navigate(href, { dangerouslySingular: true });
  return { open, link: (href) => ({ href, onPress: () => open(href) }) };
}
