import type { HotelEnquiryClientDetailView } from "@ampm/core";

import { NoteEditorSheet } from "@/components/note-editor-sheet";

import type { EnquiryNoteEditor } from "./use-enquiry-note";

/** The longest note the API accepts (hotelEnquiryClientUpdateRequest); the editor caps input at the same length. */
const ENQUIRY_NOTE_MAX = 4000;

export interface EnquiryNoteSheetProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  readonly note: EnquiryNoteEditor;
}

/**
 * Where the client writes their note. It stands beside the page's layouts, not in one, so a note half
 * written is still there when a phone is turned on its side.
 */
export function EnquiryNoteSheet({ enquiry, note }: EnquiryNoteSheetProps) {
  return (
    <NoteEditorSheet
      open={note.isEditing}
      onClose={note.close}
      title="Your note"
      initialNote={enquiry.notesClient}
      onSave={note.save}
      saving={note.isSaving}
      maxLength={ENQUIRY_NOTE_MAX}
      placeholder="e.g. We could also come a week later"
      testID="enquiry-note-sheet"
    />
  );
}
