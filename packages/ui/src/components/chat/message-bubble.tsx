import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "../text";
import { bubbleRowStyles, bubbleStyles } from "./chat.styles";

export interface MessageBubbleProps {
  readonly body: string;
  /** The reader's own message: the chosen brown, set in from the left. */
  readonly mine: boolean;
  /** Under its words: the time and its state for one's own ("Read, 11:42"), the sender's otherwise. */
  readonly meta?: string | undefined;
  /** Who it is from, as an `Avatar` before the other side's bubble; decoration beside `spokenSender`. */
  readonly avatar?: ReactNode;
  /** What a screen reader says before the text ("You said", "Ritu said"). */
  readonly spokenSender?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One chat message (CP-42 P9 and C8, TW-98): the reader's own set in from the left, the other side's
 * from the right, each with its meta line. Read as one element: who said it, what, and the meta.
 *
 *   <MessageBubble mine body="Can we move the tasting to Saturday?" meta="Read, 11:42" />
 *   <MessageBubble mine={false} body="Saturday works." meta="Ritu, 11:47" spokenSender="Ritu said" />
 */
export function MessageBubble({
  body,
  mine,
  meta,
  avatar,
  spokenSender,
  testID,
}: MessageBubbleProps) {
  const spoken = [spokenSender, body, meta].filter(Boolean).join(". ");
  return (
    <View
      className={bubbleRowStyles({ mine })}
      accessible
      accessibilityRole="text"
      accessibilityLabel={spoken}
      testID={testID}
    >
      {avatar && !mine ? <View aria-hidden>{avatar}</View> : null}
      <View className={bubbleStyles({ mine })}>
        <Text tone="primary" className="text-md">
          {body}
        </Text>
        {meta ? (
          <Text tone={mine ? "body" : "muted"} className="text-xs tabular-nums">
            {meta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
