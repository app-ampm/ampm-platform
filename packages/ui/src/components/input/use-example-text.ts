import { useState } from "react";
import { Platform, StyleSheet, type LayoutChangeEvent, type TextInputProps } from "react-native";

import { spacingPx } from "@ampm/tokens";

type Box = Pick<TextInputProps, "placeholder" | "multiline" | "onLayout" | "style">;

/** The room under the words (`fieldTextStyles`), and a hair more. */
const A_HAIR_MORE = { paddingBottom: spacingPx["3"] + StyleSheet.hairlineWidth };

/**
 * Has an iPhone draw the example text of a box of several lines. It keeps such a box when that goes and
 * takes it for the next one, whose example it only finds room for as the box changes its size: after one just
 * as tall it showed none, or the first line alone. So the box starts with a hair more room under its words,
 * and gives it back once it stands. Another example in the same box takes or gives that hair again.
 *
 *   <TextInput multiline placeholder={placeholder} {...useExampleText({ placeholder, multiline: true })} />
 */
export function useExampleText({ placeholder, multiline, onLayout, style }: Box): Partial<Box> {
  const [shown, setShown] = useState({ placeholder, hasMore: true });
  if (shown.placeholder !== placeholder) setShown({ placeholder, hasMore: !shown.hasMore });
  const given = { ...(onLayout ? { onLayout } : {}), ...(style ? { style } : {}) };
  if (Platform.OS !== "ios" || !multiline || !placeholder) return given;
  return {
    ...given,
    onLayout: (event: LayoutChangeEvent) => {
      setShown((now) => (now.hasMore ? { ...now, hasMore: false } : now));
      onLayout?.(event);
    },
    ...(shown.hasMore ? { style: [style, A_HAIR_MORE] } : {}),
  };
}
