import { useAddProposalComment, useProposalComments, type ProposalSide } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import {
  ChatComposer,
  LoadMore,
  MessageBubble,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useKeptText } from "@/lib/kept-state";

import { COMMENT_MAX_LENGTH, commentDay, spokenAuthor, type ThreadSide } from "./proposal.format";

export interface ProposalThreadProps {
  readonly proposalId: string;
  /** Who is reading: the client in the portal, or AMPM's staff. */
  readonly side: ProposalSide;
  /** Whether the version still takes comments (shared or revision requested). */
  readonly isOpen: boolean;
  /** Why it takes none, where that is not the version's own standing. */
  readonly closedNote?: string | undefined;
}

const readerOf = (side: ProposalSide): ThreadSide => (side === "client" ? "client" : "ampm");

/** The comments, oldest first, with "More comments" under them while the thread has more. */
function ThreadComments({
  proposalId,
  side,
  isOpen,
}: Pick<ProposalThreadProps, "proposalId" | "side" | "isOpen">) {
  const comments = useProposalComments(proposalId, side);
  if (comments.isPending) return <Skeleton className="h-12 w-3/5" testID="thread-loading" />;
  if (comments.isError)
    return <SectionError title="Comments" error={comments.error} onRetry={comments.refetch} />;
  if (comments.items.length === 0)
    return isOpen || side !== "client" ? (
      <Text tone="muted" testID="thread-empty">
        {side === "client" && isOpen
          ? "No comments yet. Ask AMPM anything about this version here."
          : "No comments yet."}
      </Text>
    ) : null;
  return (
    <Stack gap={3}>
      {comments.items.map((comment) => (
        <MessageBubble
          key={comment.id}
          body={comment.body}
          mine={comment.author.side === readerOf(side)}
          meta={commentDay(comment, new Date())}
          spokenSender={spokenAuthor(comment, readerOf(side))}
          testID={`comment-${comment.id}`}
        />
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

/** The field and Send; the draft clears once AMPM has the comment, and stays if it could not be sent. */
function ThreadComposer({ proposalId, side }: Pick<ProposalThreadProps, "proposalId" | "side">) {
  const [draft, setDraft] = useKeptText(`comment-${proposalId}`);
  const toast = useToast();
  const add = useAddProposalComment(proposalId, side);
  const send = (text: string): void => {
    if (add.isPending) return;
    add.mutate(text, {
      onSuccess: () => setDraft(""),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "We couldn’t send your comment. Try again.",
          tone: "danger",
        }),
    });
  };
  return (
    <ChatComposer
      value={draft}
      onChangeText={setDraft}
      onSend={send}
      sending={add.isPending}
      maxLength={COMMENT_MAX_LENGTH}
      look="pill"
      placeholder="Write a comment"
      testID="proposal-comment"
    />
  );
}

/**
 * The comment thread on one proposal version (CP-10, D-228): the client and AMPM talk about it, each
 * comment client-visible, the reader's own at the right. A decided or replaced version keeps its thread
 * to read, without the field.
 *
 *   <ProposalThread proposalId={proposal.id} side="client" isOpen={isThreadOpen(proposal.status)} />
 */
export function ProposalThread({
  proposalId,
  side,
  isOpen,
  closedNote = "This version’s comments are closed.",
}: ProposalThreadProps) {
  return (
    <Section
      title={side === "client" ? "Comments on this version" : "Comments"}
      testID="proposal-thread"
    >
      <ThreadComments proposalId={proposalId} side={side} isOpen={isOpen} />
      {isOpen ? (
        <ThreadComposer proposalId={proposalId} side={side} />
      ) : (
        <Text variant="bodySmall" tone="muted">
          {closedNote}
        </Text>
      )}
    </Section>
  );
}
