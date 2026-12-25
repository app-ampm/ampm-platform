import { useState } from "react";
import { View } from "react-native";

import { useHouseholdNotes, useWriteGuestNotes } from "@ampm/api-client";
import type { Household, HouseholdNotes } from "@ampm/core";
import { Button, InternalPanel, Row, Select, Stack, Text } from "@ampm/ui";

import { NoteEditorSheet } from "@/components/note-editor-sheet";
import { PartGate } from "@/components/part-gate";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { guestName } from "./guests.format";

const NOTE_MAX = 10_000;

export interface HouseholdNotesPanelProps {
  readonly household: Household;
  readonly canWrite: boolean;
}

/** Everyone of them together, as the choice of whom a note is about. */
const ALL_OF_THEM = "household";

interface NotesProps extends HouseholdNotesPanelProps {
  readonly notes: HouseholdNotes;
}

/** Whom the next note is about, and the note there is on them already. */
function useNoteWriting({ household, notes }: Omit<NotesProps, "canWrite">) {
  const [about, setAbout] = useState(ALL_OF_THEM);
  const [isWriting, setWriting] = useState(false);
  const write = useWriteGuestNotes(household.projectId, household.id);
  const send = useSheetChange(() => setWriting(false));
  const guest = household.guests.find(({ id }) => id === about);
  const saved = guest
    ? (notes.guests.find(({ guestId }) => guestId === guest.id)?.internalNotes ?? null)
    : notes.internalNotes;
  const save = (internalNotes: string | null): void =>
    send(write, { guestId: guest?.id ?? null, body: { internalNotes } }, () => ({
      title: internalNotes ? "The note is saved" : "The note is gone",
      tone: "success",
    }));
  return { about, setAbout, isWriting, setWriting, guest, saved, save, isSaving: write.isPending };
}

type NoteWriting = ReturnType<typeof useNoteWriting>;

/** Whom the note is about; nothing to choose in a household of one. */
function AboutWhom({
  household,
  about,
  setAbout,
}: Pick<NoteWriting, "about" | "setAbout"> & Pick<NotesProps, "household">) {
  if (household.guests.length < 2) return null;
  const people = household.guests.map((guest) => ({ value: guest.id, label: guestName(guest) }));
  return (
    <View className="min-w-40 flex-1">
      <Select
        label="About"
        value={about}
        options={[{ value: ALL_OF_THEM, label: "The household" }, ...people]}
        onChange={setAbout}
        testID="household-note-about"
      />
    </View>
  );
}

function WriteNote(props: Omit<NotesProps, "canWrite">) {
  const it = useNoteWriting(props);
  return (
    <>
      <Row gap={2} wrap align="end">
        <AboutWhom household={props.household} about={it.about} setAbout={it.setAbout} />
        <Button
          variant="secondary"
          size="sm"
          icon="edit"
          onPress={() => it.setWriting(true)}
          testID="household-note-write"
        >
          {it.saved ? "Change the note" : "Write a note"}
        </Button>
      </Row>
      <NoteEditorSheet
        open={it.isWriting}
        onClose={() => it.setWriting(false)}
        title={it.guest ? `A note on ${guestName(it.guest)}` : "A note on the household"}
        label="What the team should know"
        initialNote={it.saved}
        onSave={it.save}
        saving={it.isSaving}
        maxLength={NOTE_MAX}
        testID="household-note-sheet"
      />
    </>
  );
}

function Notes({ household, canWrite, notes }: NotesProps) {
  const nameOf = (id: string): string => {
    const guest = household.guests.find((each) => each.id === id);
    return guest ? `${guestName(guest)}: ` : "";
  };
  const onPeople = notes.guests.map(({ guestId, internalNotes }) => ({
    key: guestId,
    words: `${nameOf(guestId)}${internalNotes}`,
  }));
  const isEmpty = notes.internalNotes === null && onPeople.length === 0;
  return (
    <InternalPanel testID="household-notes">
      <Stack gap={3.5}>
        {notes.internalNotes ? <Text>{notes.internalNotes}</Text> : null}
        {onPeople.map(({ key, words }) => (
          <Text key={key}>{words}</Text>
        ))}
        {isEmpty ? <Text tone="muted">No notes yet.</Text> : null}
        {canWrite ? <WriteNote household={household} notes={notes} /> : null}
      </Stack>
    </InternalPanel>
  );
}

/**
 * What only the team reads of a household and its people (RESTRICTED-NOTES, Admin-Household): drawn, and asked for,
 * only for whoever may read it.
 *
 *   {notes.canRead ? <HouseholdNotesPanel household={household} canWrite={notes.canWrite} /> : null}
 */
export function HouseholdNotesPanel({ household, canWrite }: HouseholdNotesPanelProps) {
  const notes = useHouseholdNotes(household.projectId, household.id);
  return (
    <PartGate title="Notes" query={notes} testID="household-notes">
      {(it) => <Notes household={household} canWrite={canWrite} notes={it} />}
    </PartGate>
  );
}
