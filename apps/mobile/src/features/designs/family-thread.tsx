import { Pressable, View } from "react-native";

import { awaitsAmpm, type DesignComment } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, Stack, Text } from "@ampm/ui";

import { WaitingWords } from "@/components/waiting-words";

import { saidOn, writtenBy } from "./design-talk.format";
import type { ThreadRowProps } from "./thread-row";

/** Its number as large as a step's; pressing it shows where on the picture it is. */
function Numeral({ thread, isSelected, onSelect }: ThreadRowProps) {
  if (thread.number === null) {
    return (
      <View className="w-9.5 pt-0.5">
        <Icon name="message" size="sm" tone="accent" />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Show comment ${thread.number} on the picture`}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onSelect(thread)}
      className={cn("-mt-2.5 h-11 w-9.5 justify-center self-start rounded", focusRingStyles)}
      testID={`thread-mark-${thread.comment.id}`}
    >
      <Text
        variant="stat"
        tone="accent"
        accessibilityRole="none"
        className={cn("text-3xl", isSelected && "underline")}
      >
        {String(thread.number)}
      </Text>
    </Pressable>
  );
}

/** Somebody's words, and who and when, read as one. */
function Said({ comment }: { readonly comment: DesignComment }) {
  const on = saidOn(comment, new Date());
  return (
    <View
      accessible
      accessibilityLabel={`${writtenBy(comment)} said: ${comment.body} ${on}`}
      testID={`comment-${comment.id}`}
    >
      <Text weight="semibold" tone="primary" className="text-md">
        {comment.body}
      </Text>
      <Text className="text-md">{on}</Text>
    </View>
  );
}

/**
 * One comment of the family's as the team reads it (ADesignTeam's "What the family said"): its number in gold, their
 * words, what was answered, and whether that still waits for AMPM.
 *
 *   <FamilyThread thread={thread} isSelected={…} onSelect={show} onReply={reply} />
 */
export function FamilyThread(props: ThreadRowProps) {
  const { thread, onReply } = props;
  const { comment, replies } = thread;
  return (
    <View
      role="listitem"
      className="flex-row border-t border-subtle py-3.5"
      testID={`thread-${comment.id}`}
    >
      <Numeral {...props} />
      <Stack gap={2.5} className="min-w-0 flex-1">
        <Said comment={comment} />
        {replies.map((reply) => (
          <View key={reply.id} className="border-l-2 border-subtle pl-3.5">
            <Said comment={reply} />
          </View>
        ))}
        {awaitsAmpm(thread) ? <WaitingWords>Not answered yet</WaitingWords> : null}
        {onReply ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onReply(thread)}
            accessibilityLabel={`Reply to ${writtenBy(comment)}: ${comment.body}`}
            className="-my-2.5 self-start"
            testID={`thread-reply-${comment.id}`}
          >
            Reply
          </Button>
        ) : null}
      </Stack>
    </View>
  );
}
