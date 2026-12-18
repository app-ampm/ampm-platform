import { useState } from "react";

import { useAssistanceServices, useUpdateEnquiryNote } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { NoteEditorSheet } from "@/components/note-editor-sheet";

import { serviceNames } from "./assistance-request.form";

/** The longest note the API accepts (hotelEnquiryClientUpdateRequest); the editor caps input at the same length. */
const ENQUIRY_NOTE_MAX = 4000;

function Note({ label, text }: { readonly label: string; readonly text: string }) {
  return (
    <Stack gap={1}>
      <Text variant="eyebrow">{label}</Text>
      <Text>{text}</Text>
    </Stack>
  );
}

interface EnquiryAboutProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  /** Staff previewing the client's view (D-236): the note shows, with no editor. */
  readonly readOnly?: boolean | undefined;
}

/** The services the client asked AMPM for (CP-07 step 3, W5 slice 5c), by name. */
function RequestedServices({ keys }: { readonly keys: readonly string[] }) {
  const services = useAssistanceServices();
  return (
    <Note label="Help with" text={serviceNames(keys, services.data?.items ?? []).join(", ")} />
  );
}

/** The editing state and the save for the enquiry note; a blank field clears the note (saves null). */
function useEnquiryNote(enquiry: HotelEnquiryClientDetailView) {
  const toast = useToast();
  const update = useUpdateEnquiryNote(enquiry.id);
  const [editing, setEditing] = useState(false);
  const save = (value: string | null): void =>
    update.mutate(
      { notesClient: value },
      {
        onSuccess: () => setEditing(false),
        onError: () => toast.show({ title: "Could not save your note", tone: "danger" }),
      },
    );
  return {
    editing,
    open: () => setEditing(true),
    close: () => setEditing(false),
    save,
    saving: update.isPending,
  };
}

/**
 * The client's own note on an enquiry (B19 / CP-09): tell AMPM more about this request, or clear it. The
 * note and the `PATCH /consultancy/enquiries/:id` endpoint already exist; this adds the editor through the
 * shared note sheet. Offered only while the enquiry is live — a closed enquiry is read-only on the server
 * (updateOwnNote returns 409), so its note still shows but cannot be edited.
 */
function EnquiryNote({ enquiry, readOnly }: EnquiryAboutProps) {
  const { editing, open, close, save, saving } = useEnquiryNote(enquiry);
  if (readOnly || enquiry.status === "closed") {
    return enquiry.notesClient ? <Note label="Your note" text={enquiry.notesClient} /> : null;
  }
  return (
    <Stack gap={1}>
      <Row gap={2} justify="between">
        <Text variant="eyebrow">Your note</Text>
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          onPress={open}
          accessibilityLabel={enquiry.notesClient ? "Edit your note" : "Add a note"}
        />
      </Row>
      {enquiry.notesClient ? (
        <Text>{enquiry.notesClient}</Text>
      ) : (
        <Text tone="muted">Add a note to tell AMPM more about this request.</Text>
      )}
      <NoteEditorSheet
        open={editing}
        onClose={close}
        title="Your note"
        initialNote={enquiry.notesClient}
        onSave={save}
        saving={saving}
        maxLength={ENQUIRY_NOTE_MAX}
        placeholder="e.g. we can be flexible on the dates"
        testID="enquiry-note-sheet"
      />
    </Stack>
  );
}

/**
 * What the client told us about the enquiry: the functions, the services asked for, and their own note,
 * which they can edit.
 * A fragment, so the phone's summary card and the desktop detail panel each space it with the rest.
 */
export function EnquiryAbout({ enquiry, readOnly = false }: EnquiryAboutProps) {
  return (
    <>
      {enquiry.functionsSummary ? <Note label="Functions" text={enquiry.functionsSummary} /> : null}
      {enquiry.requestedServices.length > 0 ? (
        <RequestedServices keys={enquiry.requestedServices} />
      ) : null}
      <EnquiryNote enquiry={enquiry} readOnly={readOnly} />
    </>
  );
}
