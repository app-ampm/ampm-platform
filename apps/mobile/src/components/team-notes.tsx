import type { ComponentProps } from "react";
import { View } from "react-native";

import { useMe, type CursorListResult } from "@ampm/api-client";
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

type NotesOf = CursorListResult<ClientRequestNote>;

interface NoteProps {
  readonly note: ClientRequestNote;
  readonly isMine: boolean;
  readonly testID: string;
}

/** What somebody of the team wrote, and who and when, read as one. */
function Note({ note, isMine, testID }: NoteProps) {
  const meta = `${isMine ? "You" : note.author.name}, ${dayWords(note.createdAt, new Date())}`;
  return (
    <View accessible accessibilityLabel={`${note.body} ${meta}`} className="gap-1" testID={testID}>
      <Text>{note.body}</Text>
      <Text tone="muted" className="text-md">
        {meta}
      </Text>
    </View>
  );
}

function Notes({ notes, testID }: { readonly notes: NotesOf; readonly testID: string }) {
  const readerId = useMe().data?.principal.userId;
  if (notes.isPending) return <Skeleton className="h-12 w-full" testID={`${testID}s-loading`} />;
  if (notes.isError) {
    return <SectionError title="Notes" error={notes.error} onRetry={() => void notes.refetch()} />;
  }
  if (notes.items.length === 0) {
    return <Text tone="muted">No notes yet. What you write here never reaches the family.</Text>;
  }
  return (
    <Stack gap={3.5}>
      {notes.items.map((note) => (
        <Note
          key={note.id}
          note={note}
          isMine={note.author.id === readerId}
          testID={`${testID}-${note.id}`}
        />
      ))}
      <LoadMore
        hasMore={notes.hasMore}
        loading={notes.isLoadingMore}
        failed={notes.loadMoreError}
        onLoadMore={notes.loadMore}
        label="More notes"
        testID={`${testID}s-more`}
      />
    </Stack>
  );
}

export interface TeamNotesProps {
  readonly notes: NotesOf;
  /** Keeps what is written; left out for someone who only reads. */
  readonly add?: {
    readonly isPending: boolean;
    readonly mutateAsync: (body: string) => Promise<ClientRequestNote>;
  };
  /** Over them; "Only the team sees this" unless it has to say which of several things they are about. */
  readonly label?: string | undefined;
  /** What a half-written note is kept under while the page's parts move: one for each thing noted on. */
  readonly keptAs: string;
  /** In the singular: the panel is `${testID}s`, a note `${testID}-<id>`. */
  readonly testID: string;
}

function NoteField({
  add,
  keptAs,
  testID,
}: Pick<TeamNotesProps, "keptAs" | "testID"> & Required<Pick<TeamNotesProps, "add">>) {
  const [draft, setDraft] = useKeptText(keptAs);
  const change = useSheetChange(() => setDraft(""));
  const send: ComponentProps<typeof ChatComposer>["onSend"] = (body) => {
    if (!add.isPending) change(add, body, () => null);
  };
  return (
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
      testID={testID}
    />
  );
}

/**
 * What the team says among itself about something of a wedding (Admin-Requests, "Only the team sees this"), a request
 * of the family's or a design, and the field to add to it. No family ever reads one.
 *
 *   <TeamNotes notes={useRequestNotes(id)} add={useAddRequestNote(id)} keptAs={`team-note-${id}`} testID="request-note" />
 */
export function TeamNotes({ notes, add, label, keptAs, testID }: TeamNotesProps) {
  return (
    <InternalPanel label={label} testID={`${testID}s`}>
      <Stack gap={3.5}>
        <Notes notes={notes} testID={testID} />
        {add ? <NoteField add={add} keptAs={keptAs} testID={testID} /> : null}
      </Stack>
    </InternalPanel>
  );
}
