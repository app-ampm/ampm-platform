import { View } from "react-native";

import { uiCopy } from "../../copy";
import { typingDotStyles, typingStyles } from "./chat.styles";

export interface TypingIndicatorProps {
  /** Who is typing, for screen readers ("Ritu is typing"); without it, "Typing". */
  readonly name?: string | null | undefined;
  readonly testID?: string | undefined;
}

/**
 * The other side is typing (CP-42 P9): three dots in a small glass pill at the left, announced politely.
 *
 *   {typing ? <TypingIndicator name={typing.name} /> : null}
 */
export function TypingIndicator({ name, testID }: TypingIndicatorProps) {
  const spoken = name ? uiCopy.chat.typing(name) : uiCopy.chat.someoneTyping;
  return (
    <View
      className={typingStyles}
      accessible
      accessibilityRole="text"
      accessibilityLabel={spoken}
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {([0, 1, 2] as const).map((step) => (
        <View key={step} className={typingDotStyles({ step })} />
      ))}
    </View>
  );
}
