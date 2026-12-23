import { View } from "react-native";

import { useAddRequestNote, useMe, useRequestNotes } from "@ampm/api-client";
import { CLIENT_REQUEST_TEXT_MAX, type ClientRequestNote } from "@ampm/core";
import {
  ChatComposer,
  InternalPanel,
  LoadMore,
  SectionError,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { dayWords } from "@/features/requests/requests.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

/** What somebody of the team wrote, and who and when, read as one. */
function Note({ note, isMine }: { readonly note: ClientRequestNote; readonly isMine: boolean }) {
  const meta = `${isMine ? "You" : note.author.name}, ${dayWords(note.createdAt, new Date())}`;
  return (
    <View
      accessible
      accessibilityLabel={`${note.body} ${meta}`}
      className="gap-1"
      testID={`request-note-${note.id}`}
    >
      <Text>{note.body}</Text>
      <Text tone="muted" className="text-md">
        {meta}
      </Text>
    </View>
  );
}

function Notes({ requestId }: { readonly requestId: string }) {
  const notes = useRequestNotes(requestId);
  const readerId = useMe().data?.principal.userId;
  if (notes.isPending) return <Skeleton className="h-12 w-full" testID="request-notes-loading" />;
  if (notes.isError) {
    return <SectionError title="Notes" error={notes.error} onRetry={() => void notes.refetch()} />;
  }
  if (notes.items.length === 0) {
    return <Text tone="muted">No notes yet. What you write here never reaches the family.</Text>;
  }
  return (
    <Stack gap={3.5}>
      {notes.items.map((note) => (
        <Note key={note.id} note={note} isMine={note.author.id === readerId} />
      ))}
      <LoadMore
        hasMore={notes.hasMore}
        loading={notes.isLoadingMore}
        failed={notes.loadMoreError}
        onLoadMore={notes.loadMore}
        label="More notes"
        testID="request-notes-more"
      />
    </Stack>
  );
}

/**
 * What the team says among itself about a request (Admin-Requests, "Only the team sees this"), and the field to
 * add to it. Whoever has the request, and whoever wrote a note before, is told. No family ever reads one.
 *
 *   <RequestNotes requestId={request.id} />
 */
export function RequestNotes({ requestId }: { readonly requestId: string }) {
  const [draft, setDraft] = useKeptText(`team-note-${requestId}`);
  const add = useAddRequestNote(requestId);
  const change = useSheetChange(() => setDraft(""));
  const send = (body: string): void => {
    if (!add.isPending) change(add, body, () => null);
  };
  return (
    <InternalPanel testID="request-notes">
      <Stack gap={3.5}>
        <Notes requestId={requestId} />
        <ChatComposer
          look="pill"
          value={draft}
          onChangeText={setDraft}
          onSend={send}
          sending={add.isPending}
          maxLength={CLIENT_REQUEST_TEXT_MAX}
          placeholder="Leave the team a note"
          label="A note for the team"
          sendLabel="Keep the note"
          testID="request-note"
        />
      </Stack>
    </InternalPanel>
  );
}
