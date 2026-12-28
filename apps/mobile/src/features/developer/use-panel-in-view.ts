import { useEffect, useRef, type ComponentRef, type RefObject } from "react";
import { Platform, type View } from "react-native";

/** What a browser's own element can do that a `View` does not say. */
interface BrowserElement {
  readonly getBoundingClientRect: () => { readonly top: number };
  readonly scrollIntoView: (options: { readonly block: "start" }) => void;
}

/** Further down the window than this, a panel that was just opened is hardly seen. */
const LOW = 0.6;

/**
 * Brings the panel that was just opened up into the window, for a button above it that opens it; and, when `asked` goes up,
 * the panel somebody was sent to, open already or not. In a browser at a desk alone: a phone gives a panel the page to
 * itself.
 *
 *   const panel = usePanelInView(system, asked);
 *   <View ref={panel}>…</View>
 */
export function usePanelInView(
  open: string,
  asked: number,
): RefObject<ComponentRef<typeof View> | null> {
  const panel = useRef<ComponentRef<typeof View>>(null);
  const last = useRef({ open, asked });
  useEffect(() => {
    const isAsked = last.current.asked !== asked;
    if (!isAsked && last.current.open === open) return;
    last.current = { open, asked };
    if (Platform.OS !== "web") return;
    const element = panel.current as unknown as BrowserElement | null;
    if (!element) return;
    if (isAsked || element.getBoundingClientRect().top > window.innerHeight * LOW) {
      element.scrollIntoView({ block: "start" });
    }
  }, [open, asked]);
  return panel;
}
