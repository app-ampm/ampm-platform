import { ScrollView } from "react-native";

import { useChatConsole } from "@ampm/api-client";
import { FilterChip } from "@ampm/ui";

/**
 * The console's canned replies (configuration `chat.console`, D-223) as a row of chips over the
 * composer: choosing one puts its text in the draft, to send as it is or change first.
 */
export function CannedReplies({ onPick }: { readonly onPick: (body: string) => void }) {
  const replies = useChatConsole().data?.cannedReplies ?? [];
  if (replies.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-2 py-1"
      accessibilityLabel="Canned replies"
      testID="console-canned"
    >
      {replies.map((reply, index) => (
        <FilterChip
          key={`${reply.title}-${index}`}
          label={reply.title}
          icon="copy"
          onPress={() => onPick(reply.body)}
          testID={`console-canned-${index}`}
        />
      ))}
    </ScrollView>
  );
}
