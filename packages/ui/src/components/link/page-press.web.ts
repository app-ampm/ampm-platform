import { Link } from "expo-router";
import type { GestureResponderEvent } from "react-native";

import type { PressTarget } from "./page-press.types";

export type { PageHref, PageLink, PagePressProps, PressTarget } from "./page-press.types";

/** The keys that ask the browser for a new tab, a new window or a download. */
interface HeldKeys {
  readonly metaKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
}

/** react-native-web hands on the browser's own click, which says which keys were held. */
const isForBrowser = ({ metaKey, ctrlKey, shiftKey, altKey }: HeldKeys): boolean =>
  [metaKey, ctrlKey, shiftKey, altKey].some(Boolean);

/**
 * The web's half of `pagePress` (page-press.ts): with an address the Pressable is drawn as an `<a href>`,
 * which the browser opens in a new tab, copies or shows at the foot of the window. A plain press goes to
 * `onPress` and the browser stays on the page; one with a key held is the browser's, and `onPress` is
 * not called.
 */
export function pagePress({ href, onPress }: PressTarget) {
  if (href === undefined) return { accessibilityRole: "button" as const, onPress };
  return {
    accessibilityRole: "link" as const,
    href: Link.resolveHref(href),
    onPress: (event: GestureResponderEvent & HeldKeys) => {
      if (isForBrowser(event)) return;
      event.preventDefault();
      onPress();
    },
  };
}
