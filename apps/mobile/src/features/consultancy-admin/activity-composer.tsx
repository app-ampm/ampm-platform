import { useState } from "react";

import { useStaffAccess } from "@ampm/api-client";
import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { ActivityEntryForm } from "./activity-entry-form";
import { InternalNoteForm } from "./internal-note-form";

const ENQUIRY_UPDATE = "consultancy.enquiries.update";

type Enquiry = Pick<HotelEnquiryStaffDetailView, "id" | "status" | "notesInternal">;

/**
 * The writing side of an enquiry's activity (TW-27): add a hotel's reply, a negotiation note or an
 * update for the client, or change the standing internal note. Nothing for a reader who may not work the
 * enquiry, and nothing on a closed one, whose history is done; the server refuses both. The note's button
 * needs the notes grant too: without it `notesInternal` is absent, and saving blind could wipe a note.
 *
 *   <ActivityComposer enquiry={enquiry} />
 */
export function ActivityComposer({ enquiry }: { readonly enquiry: Enquiry }) {
  const [open, setOpen] = useState<"entry" | "note" | null>(null);
  const canWrite = useStaffAccess().holds(ENQUIRY_UPDATE);
  if (!canWrite || enquiry.status === "closed") return null;
  const close = (): void => setOpen(null);
  const note = enquiry.notesInternal;
  if (open === "entry") return <ActivityEntryForm enquiry={enquiry} onDone={close} />;
  if (open === "note" && note !== undefined)
    return <InternalNoteForm enquiryId={enquiry.id} note={note} onDone={close} />;
  return (
    <Row gap={2} wrap>
      <Button variant="secondary" size="sm" icon="plus" onPress={() => setOpen("entry")}>
        Add to activity
      </Button>
      {note === undefined ? null : (
        <Button variant="ghost" size="sm" onPress={() => setOpen("note")}>
          {note === null ? "Add an internal note" : "Edit the internal note"}
        </Button>
      )}
    </Row>
  );
}
