import { use, useCallback, type ComponentRef, type RefObject } from "react";
import { Platform, type View } from "react-native";

import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { ScrollPlaceContext } from "./scroll-place";

type Part = ComponentRef<typeof View>;

/** Brings a part of the page to the top of it. Does nothing outside a `Screen` that scrolls. */
export type ScrollToPart = (part: RefObject<Part | null>) => void;

/** In a browser a view is the element itself. */
function goInBrowser(part: Part, isStill: boolean): void {
  const element = part as unknown as HTMLElement;
  element.scrollIntoView({ behavior: isStill ? "auto" : "smooth", block: "start" });
  // A part takes no focus of its own; -1 lets it, without a stop for the Tab key.
  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

/**
 * For a page's own links to its parts (AHotel's Venues, Rooms, Getting there): goes there, at once under reduced
 * motion. In a browser the keyboard goes with it, so that Tab carries on from the part.
 *
 *   const scrollTo = useScrollToPart();
 *   <Button onPress={() => scrollTo(venues)}>Venues</Button>  …  <Band ref={venues}>…</Band>
 */
export function useScrollToPart(): ScrollToPart {
  const place = use(ScrollPlaceContext);
  const isStill = useReducedMotion();
  return useCallback(
    (part) => {
      const view = part.current;
      if (!view || !place) return;
      if (Platform.OS === "web") return goInBrowser(view, isStill);
      const { scroll, above } = place;
      const content = scroll.current?.getInnerViewRef();
      if (!content) return;
      view.measureLayout(content, (_x, y) =>
        scroll.current?.scrollTo({ y: Math.max(y - above, 0), animated: !isStill }),
      );
    },
    [isStill, place],
  );
}
