import { Pressable, View } from "react-native";

import type { DesignComment, DesignThread } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, PinMark, Stack, Text } from "@ampm/ui";

import { commentMeta, spokenAuthor } from "@/features/consultancy/proposal.format";

import { writtenBy } from "./design-talk.format";

export interface ThreadRowProps {
  readonly thread: DesignThread;
  readonly isSelected: boolean;
  /** Shows its pin on the picture. */
  readonly onSelect: (thread: DesignThread) => void;
  /** Left out for someone who only reads. */
  readonly onReply?: ((thread: DesignThread) => void) | undefined;
}

/** Its number, which shows where on the picture it is; a sign of its own for a comment on all of the design. */
function Mark({ thread, isSelected, onSelect }: ThreadRowProps) {
  if (thread.number === null)
    return (
      <View className="h-9.5 w-9.5 items-center justify-center rounded-full bg-surface-inset">
        <Icon name="message" size="sm" />
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Show comment ${thread.number} on the picture`}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onSelect(thread)}
      hitSlop={4}
      className={cn("rounded-full", focusRingStyles)}
      testID={`thread-mark-${thread.comment.id}`}
    >
      <PinMark number={thread.number} isSelected={isSelected} />
    </Pressable>
  );
}

/** Somebody's words, and who and when, read as one. */
function Said({ comment }: { readonly comment: DesignComment }) {
  return (
    <View
      accessible
      accessibilityLabel={`${spokenAuthor(comment, "client")}: ${comment.body} ${commentMeta(comment)}`}
      testID={`comment-${comment.id}`}
    >
      <Text weight="semibold">{comment.body}</Text>
      <Text tone="muted" className="text-md">
        {commentMeta(comment)}
      </Text>
    </View>
  );
}

/** What was answered to it, the oldest first, set in under it. */
function Replies({ thread: { replies } }: Pick<ThreadRowProps, "thread">) {
  if (replies.length === 0) return null;
  return (
    <Stack gap={2.5} className="border-l-2 border-subtle pl-3.5">
      {replies.map((reply) => (
        <Said key={reply.id} comment={reply} />
      ))}
    </Stack>
  );
}

/**
 * One comment on a design as the family reads it, with its number, what was answered to it, and the way to answer
 * (App-Approve). The team's own row is a `FamilyThread`.
 *
 *   <ThreadRow thread={thread} isSelected={…} onSelect={show} onReply={reply} />
 */
export function ThreadRow(props: ThreadRowProps) {
  const { thread, onReply } = props;
  return (
    <View className="flex-row gap-3.5" testID={`thread-${thread.comment.id}`}>
      <Mark {...props} />
      <Stack gap={2} className="min-w-0 flex-1">
        <Said comment={thread.comment} />
        <Replies thread={thread} />
        {onReply ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onReply(thread)}
            accessibilityLabel={`Reply to ${writtenBy(thread.comment)}: ${thread.comment.body}`}
            className="-mt-2 self-start"
            testID={`thread-reply-${thread.comment.id}`}
          >
            Reply
          </Button>
        ) : null}
      </Stack>
    </View>
  );
}
