import { View } from "react-native";

import { Text } from "../text";
import { bubbleRowStyles, bubbleStyles } from "./chat.styles";

export interface MessageBubbleProps {
  readonly body: string;
  /** The reader's own message: at the right, in peacock. */
  readonly mine: boolean;
  /** The line under it: the time and its state for one's own ("11:42 · Read"), the sender's otherwise. */
  readonly meta?: string | undefined;
  /** What a screen reader says before the text ("You said", "Ritu said"). */
  readonly spokenSender?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One chat message (CP-42 P9 and C8, TW-98): the reader's own at the right, the other side's at the
 * left, each with its meta line. Read as one element: who said it, what, and the meta.
 *
 *   <MessageBubble mine body="Can we move the tasting to Saturday?" meta="11:42 · Read" />
 *   <MessageBubble mine={false} body="Saturday works." meta="Ritu · 11:47" spokenSender="Ritu said" />
 */
export function MessageBubble({ body, mine, meta, spokenSender, testID }: MessageBubbleProps) {
  const spoken = [spokenSender, body, meta].filter(Boolean).join(". ");
  return (
    <View
      className={bubbleRowStyles({ mine })}
      accessible
      accessibilityRole="text"
      accessibilityLabel={spoken}
      testID={testID}
    >
      <View className={bubbleStyles({ mine })}>
        <Text variant="body" tone="primary">
          {body}
        </Text>
      </View>
      {meta ? (
        <Text variant="caption" weight="medium" tone="muted" className="tabular-nums">
          {meta}
        </Text>
      ) : null}
    </View>
  );
}
