import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "../text";
import { bubbleColumnStyles, bubbleRowStyles, bubbleStyles } from "./chat.styles";

export interface MessageBubbleProps {
  readonly body: string;
  /** The reader's own message: at the right, in peacock. */
  readonly mine: boolean;
  /** The line under it: the time and its state for one's own ("Read, 11:42"), the sender's otherwise. */
  readonly meta?: string | undefined;
  /** Who it is from, as an `Avatar` before the other side's bubble; decoration beside `spokenSender`. */
  readonly avatar?: ReactNode;
  /** What a screen reader says before the text ("You said", "Ritu said"). */
  readonly spokenSender?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One chat message (CP-42 P9 and C8, TW-98): the reader's own at the right, the other side's at the
 * left, each with its meta line. Read as one element: who said it, what, and the meta.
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
      <View className={bubbleColumnStyles({ mine })}>
        <View className={bubbleStyles({ mine })}>
          <Text variant="body" tone="primary" className="text-md md:text-base">
            {body}
          </Text>
        </View>
        {meta ? (
          <Text variant="caption" weight="medium" tone="muted" className="tabular-nums">
            {meta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
