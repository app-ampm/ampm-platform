import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { ScrollViewInstance, ScrollViewProps } from "react-native";

import { useKeyboardAtRest } from "../../hooks/use-typed-field-in-view";

type Listeners = Pick<ScrollViewProps, "onLayout" | "onContentSizeChange">;

/**
 * Keeps a page's last line in sight for whoever adds to it: when `key` changes the page goes to its foot, once
 * the line they added is there, and each time their keyboard takes room from the page before that. It stays put
 * when it first shows. `others` are the page's own listeners, told first.
 *
 *   <ScrollView ref={scroll} {...useFollowEnd(scroll, linesSent, {})} />
 */
export function useFollowEnd(
  scroll: RefObject<ScrollViewInstance | null>,
  key: number | undefined,
  others: Listeners,
): Listeners {
  const last = useRef(key);
  const isDue = useRef(false);
  const height = useRef(0);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    isDue.current = true;
  }, [key]);
  const goIfDue = useCallback(() => {
    if (isDue.current) scroll.current?.scrollToEnd({ animated: false });
  }, [scroll]);
  // An iPhone's page gets shorter in steps beside the keyboard: until it rests, its end is not the last line.
  useKeyboardAtRest(key === undefined, goIfDue);
  // A page that follows nothing listens to nothing.
  if (key === undefined) return {};
  return {
    onLayout: (event) => {
      others.onLayout?.(event);
      const { height: now } = event.nativeEvent.layout;
      const isLess = now < height.current;
      height.current = now;
      // The page is told of it before it is drawn that short.
      if (isLess) requestAnimationFrame(goIfDue);
    },
    onContentSizeChange: (width, tall) => {
      others.onContentSizeChange?.(width, tall);
      goIfDue();
      isDue.current = false;
    },
  };
}
