import type { ComponentProps } from "react";
import { View } from "react-native";

import {
  useAddDesignNote,
  useDesignNotes,
  useMe,
  type CursorListResult,
  type DesignVersionOf,
} from "@ampm/api-client";
import { CLIENT_REQUEST_TEXT_MAX, type ClientRequestNote } from "@ampm/core";
import {
  ChatComposer,
  InternalPanel,
  LoadMore,
  MessageBubble,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { dayWords } from "@/features/requests/requests.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

const WRITE = "Write to the team";

export interface BetweenUsProps {
  readonly of: DesignVersionOf;
  readonly versionNumber: number;
  /** Left out of the page's reach for someone who only reads. */
  readonly canWrite: boolean;
}

function Notes({ notes }: { readonly notes: CursorListResult<ClientRequestNote> }) {
  const readerId = useMe().data?.principal.userId;
  if (notes.isPending) {
    return <Skeleton className="h-16 w-4/5 rounded" testID="design-notes-loading" />;
  }
  if (notes.isError) {
    return <SectionError title="Notes" error={notes.error} onRetry={() => void notes.refetch()} />;
  }
  if (notes.items.length === 0) {
    return (
      <Text tone="muted" className="text-md">
        No notes yet. What you write here never reaches the family.
      </Text>
    );
  }
  return (
    <Stack gap={2.5}>
      {notes.items.map(({ id, author, body, createdAt }) => (
        <MessageBubble
          key={id}
          body={body}
          mine={author.id === readerId}
          meta={`${author.id === readerId ? "You" : author.name}, ${dayWords(createdAt, new Date())}`}
          testID={`design-note-${id}`}
        />
      ))}
      <LoadMore
        hasMore={notes.hasMore}
        loading={notes.isLoadingMore}
        failed={notes.loadMoreError}
        onLoadMore={notes.loadMore}
        label="More notes"
        testID="design-notes-more"
      />
    </Stack>
  );
}

/** The field for a note; one that is half written is kept for its own version. */
function NoteField({ of }: Pick<BetweenUsProps, "of">) {
  const add = useAddDesignNote(of);
  const [draft, setDraft] = useKeptText(`design-note-${of.versionId}`);
  const change = useSheetChange(() => setDraft(""));
  const send: ComponentProps<typeof ChatComposer>["onSend"] = (body) => {
    if (!add.isPending) change(add, body, () => null);
  };
  return (
    // Named, as the page has a second Send, which goes to the family.
    <View role="group" aria-label={WRITE}>
      <ChatComposer
        look="pill"
        value={draft}
        onChangeText={setDraft}
        onSend={send}
        sending={add.isPending}
        maxLength={CLIENT_REQUEST_TEXT_MAX}
        placeholder={WRITE}
        label={WRITE}
        testID="design-note"
      />
    </View>
  );
}

/**
 * What the team says among itself about the version that is looked at, before the family sees it and after (ADesignTeam's
 * "Between us"), and the field to add to it. No family ever reads it.
 *
 *   <BetweenUs of={{ projectId, designId, versionId }} versionNumber={2} canWrite={rights.canWriteNotes} />
 */
export function BetweenUs({ of, versionNumber, canWrite }: BetweenUsProps) {
  const notes = useDesignNotes(of);
  return (
    <Section title="Between us">
      <InternalPanel
        label={`Only the team sees this, about version ${versionNumber}`}
        testID="design-notes"
      >
        <Stack gap={3.5} className="pt-1.5">
          <Notes notes={notes} />
          {canWrite ? <NoteField of={of} /> : null}
        </Stack>
      </InternalPanel>
    </Section>
  );
}
