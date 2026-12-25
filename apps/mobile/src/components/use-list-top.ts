import { useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { Platform, type View } from "react-native";

/** What a browser's own element can do that a `View` does not say. */
interface BrowserElement {
  readonly getBoundingClientRect: () => { readonly top: number };
  readonly scrollIntoView: (options: { readonly block: "start" }) => void;
}

/**
 * Brings a list back to its first row when what it shows changes under someone who had moved down it: its kinds stay
 * in the window (`StaysInView`), so another can be picked from anywhere. In a browser only; in the app they move with
 * the page, and a pick is made at its top.
 *
 *   const top = useListTop(kind);
 *   <View ref={top}><Groups … /></View>
 */
export function useListTop(shown: string): RefObject<ComponentRef<typeof View> | null> {
  const list = useRef<ComponentRef<typeof View>>(null);
  const last = useRef(shown);
  useEffect(() => {
    if (last.current === shown) return;
    last.current = shown;
    if (Platform.OS !== "web") return;
    const element = list.current as unknown as BrowserElement | null;
    if (element && element.getBoundingClientRect().top < 0) {
      element.scrollIntoView({ block: "start" });
    }
  }, [shown]);
  return list;
}
