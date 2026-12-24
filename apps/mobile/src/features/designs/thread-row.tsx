import { Pressable, View } from "react-native";

import { awaitsAmpm, type DesignComment, type DesignThread } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, PinMark, Stack, Text } from "@ampm/ui";

import { commentMeta, spokenAuthor, type ThreadSide } from "@/features/consultancy/proposal.format";

import { writtenBy } from "./design-talk.format";

export interface ThreadRowProps {
  readonly thread: DesignThread;
  readonly reader: ThreadSide;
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

interface SaidProps {
  readonly comment: DesignComment;
  readonly reader: ThreadSide;
}

/** Somebody's words, and who and when, read as one. */
function Said({ comment, reader }: SaidProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${spokenAuthor(comment, reader)}: ${comment.body} ${commentMeta(comment)}`}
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
function Replies({ thread: { replies }, reader }: Pick<ThreadRowProps, "thread" | "reader">) {
  if (replies.length === 0) return null;
  return (
    <Stack gap={2.5} className="border-l-2 border-subtle pl-3.5">
      {replies.map((reply) => (
        <Said key={reply.id} comment={reply} reader={reader} />
      ))}
    </Stack>
  );
}

/**
 * One comment on a design with its number, what was answered to it, and the way to answer (App-Approve, Admin-Designs).
 * The team reads which still wait for them.
 *
 *   <ThreadRow thread={thread} reader="client" isSelected={…} onSelect={show} onReply={reply} />
 */
export function ThreadRow(props: ThreadRowProps) {
  const { thread, reader, onReply } = props;
  const isWaiting = reader === "ampm" && awaitsAmpm(thread);
  return (
    <View className="flex-row gap-3.5" testID={`thread-${thread.comment.id}`}>
      <Mark {...props} />
      <Stack gap={2} className="min-w-0 flex-1">
        <Said comment={thread.comment} reader={reader} />
        <Replies thread={thread} reader={reader} />
        {isWaiting ? <Text className="text-md">Not answered yet.</Text> : null}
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
