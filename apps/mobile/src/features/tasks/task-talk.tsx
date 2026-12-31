import { useAddTaskComment, useMe, useTaskComments } from "@ampm/api-client";
import {
  ChatComposer,
  LoadMore,
  MessageBubble,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import { commentMeta } from "./task-page.format";

const COMMENT_MAX = 10_000;

function Comments({ taskId }: { readonly taskId: string }) {
  const comments = useTaskComments(taskId);
  const userId = useMe().data?.principal.userId;
  if (comments.isPending)
    return <Skeleton className="h-14 w-full rounded-md" testID="task-talk-loading" />;
  if (comments.isError) {
    return <SectionError title="Notes" error={comments.error} onRetry={comments.refetch} />;
  }
  if (comments.items.length === 0) {
    return <Text tone="muted">Nothing said yet. Only the team reads what is written here.</Text>;
  }
  return (
    <Stack gap={3}>
      {comments.items.map((comment) => {
        const isMine = comment.author.id === userId;
        return (
          <MessageBubble
            key={comment.id}
            body={comment.body}
            mine={isMine}
            meta={commentMeta(comment, isMine, new Date())}
            testID={`task-comment-${comment.id}`}
          />
        );
      })}
      <LoadMore
        hasMore={comments.hasMore}
        loading={comments.isLoadingMore}
        failed={comments.loadMoreError}
        onLoadMore={comments.loadMore}
        label="More notes"
      />
    </Stack>
  );
}

/**
 * What the team says about a task (ATaskOne's "Notes"), oldest first, and the field to answer in: whoever does it and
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
    <Section title="Notes" testID="task-talk">
      <Comments taskId={taskId} />
      <ChatComposer
        look="pill"
        value={draft}
        onChangeText={setDraft}
        onSend={send}
        sending={add.isPending}
        maxLength={COMMENT_MAX}
        placeholder="Write a note for the team"
        label="A note for the team"
        sendLabel="Send"
        testID="task-comment"
      />
    </Section>
  );
}
