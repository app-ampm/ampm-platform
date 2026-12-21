import { ScrollView } from "react-native";

import { useChatConsole } from "@ampm/api-client";
import { FilterChip } from "@ampm/ui";

/**
 * Quick answers over the field on a phone (Team-Chat; configuration `chat.console`, D-223): one press
 * puts a saved reply in the draft, to send as it is or change first.
 */
export function CannedReplies({ onPick }: { readonly onPick: (body: string) => void }) {
  const replies = useChatConsole().data?.cannedReplies ?? [];
  if (replies.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-2"
      accessibilityLabel="Quick answers"
      testID="console-canned"
    >
      {replies.map((reply, index) => (
        <FilterChip
          key={`${reply.title}-${index}`}
          label={reply.title}
          onPress={() => onPick(reply.body)}
          testID={`console-canned-${index}`}
        />
      ))}
    </ScrollView>
  );
}
