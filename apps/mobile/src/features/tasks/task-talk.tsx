import { View } from "react-native";

import { useAddTaskComment, useMe, useTaskComments } from "@ampm/api-client";
import type { TaskComment } from "@ampm/core";
import { Avatar, ChatComposer, LoadMore, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import { commentMeta } from "./task-page.format";

const COMMENT_MAX = 10_000;
const TITLE = "Talk about it";

interface CommentProps {
  readonly comment: TaskComment;
  readonly isMine: boolean;
}

/** Who spoke, what they said and when, read as one. */
function Comment({ comment, isMine }: CommentProps) {
  const { id, author, body } = comment;
  const meta = commentMeta(comment, isMine, new Date());
  return (
    <View
      accessible
      accessibilityLabel={`${body} ${meta}`}
      className="flex-row items-start gap-3"
      testID={`task-comment-${id}`}
    >
      <Avatar name={author.name} tone={isMine ? "brand" : "highlight"} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text>{body}</Text>
        <Text variant="bodySmall" tone="muted">
          {meta}
        </Text>
      </View>
    </View>
  );
}

function Comments({ taskId }: { readonly taskId: string }) {
  const comments = useTaskComments(taskId);
  const userId = useMe().data?.principal.userId;
  if (comments.isPending) return <Skeleton className="h-14 w-full" testID="task-talk-loading" />;
  if (comments.isError) {
    return <SectionError title="Comments" error={comments.error} onRetry={comments.refetch} />;
  }
  if (comments.items.length === 0) {
    return <Text tone="muted">Nothing said yet. Only the team reads what is written here.</Text>;
  }
  return (
    <Stack gap={4}>
      {comments.items.map((comment) => (
        <Comment key={comment.id} comment={comment} isMine={comment.author.id === userId} />
      ))}
      <LoadMore
        hasMore={comments.hasMore}
        loading={comments.isLoadingMore}
        failed={comments.loadMoreError}
        onLoadMore={comments.loadMore}
        label="More comments"
      />
    </Stack>
  );
}

/**
 * What the team says about a task (Admin-Task), oldest first, and the field to answer in: whoever does it and
 * whoever gave it out are told.
 *
 *   <TaskTalk taskId={task.id} />
 */
export function TaskTalk({ taskId }: { readonly taskId: string }) {
  const [draft, setDraft] = useKeptText(`task-comment-${taskId}`);
  const add = useAddTaskComment(taskId);
  const change = useSheetChange(() => setDraft(""));
  const send = (body: string): void => {
    if (add.isPending) return;
    change(add, body, () => null);
  };
  return (
    <Panel title={TITLE} testID="task-talk">
      <Comments taskId={taskId} />
      <ChatComposer
        look="paper"
        value={draft}
        onChangeText={setDraft}
        onSend={send}
        sending={add.isPending}
        maxLength={COMMENT_MAX}
        placeholder="Write a comment"
        sendLabel="Send the comment"
        testID="task-comment"
      />
    </Panel>
  );
}
