import type { ReactNode } from "react";
import { View } from "react-native";

const MAIN_ID = "page";

/**
 * What a window is there for, beside the menu round it: a browser's `main`, which a screen reader finds and the link past
 * the menu leads to (`SkipLink`). One at a time: the stack of pages, or what stands in its place.
 *
 *   <MainPart><Stack /></MainPart>
 */
export function MainPart({ children }: { readonly children: ReactNode }) {
  return (
    <View role="main" id={MAIN_ID} tabIndex={-1} className="flex-1 web:outline-none">
      {children}
    </View>
  );
}

/** The address of that part inside the document. */
export const MAIN_ADDRESS = `#${MAIN_ID}`;

/** Puts the focus at the start of that part, in a browser. */
export function focusMainPart(): void {
  document.getElementById(MAIN_ID)?.focus();
}
