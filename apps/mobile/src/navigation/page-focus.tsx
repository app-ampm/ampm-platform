import { useIsFocused } from "expo-router";
import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { View, type FocusEvent } from "react-native";

import { focusPage } from "./focus-page";

/** The page a visit opens with: a browser starts at its top by itself. */
let isArriving = true;

/**
 * A page of the browser's stack that takes the keyboard and the screen reader with it (D-470). When it comes in front,
 * the focus goes to its title, which a screen reader reads out, and Tab goes on from there; without it the focus stays
 * on the menu, or nowhere, and nothing says that the page is another. Back puts it where it was left on the page.
 *
 *   <Stack screenLayout={({ children }) => <PageFocus>{children}</PageFocus>} />
 */
export function PageFocus({ children }: { readonly children: ReactNode }) {
  const isInFront = useIsFocused();
  const page = useRef<ComponentRef<typeof View>>(null);
  const leftAt = useRef<unknown>(null);
  useEffect(() => {
    if (!isInFront) return undefined;
    if (isArriving) {
      isArriving = false;
      return undefined;
    }
    return focusPage(page.current, leftAt.current);
  }, [isInFront]);
  const noteFocus = (event: FocusEvent) => {
    leftAt.current = event.target;
  };
  return (
    <View ref={page} onFocus={noteFocus} className="flex-1">
      {children}
    </View>
  );
}
