import { useState } from "react";

import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Button, InternalPanel, Text } from "@ampm/ui";

import { InternalNoteForm } from "./internal-note-form";
import { useCanWorkEnquiry } from "./use-can-work-enquiry";

/**
 * The team's one standing note on a request, never the client's (RESTRICTED-NOTES). It is there only for a reader the
 * server sends it to, and its button needs that too: without the grant `notesInternal` is absent, and saving blind could
 * wipe a note. Nothing for somebody who may only read while there is none.
 */
export function EnquiryTeamNote({ enquiry }: { readonly enquiry: HotelEnquiryStaffDetailView }) {
  const [isWriting, setIsWriting] = useState(false);
  const canWork = useCanWorkEnquiry(enquiry);
  const note = enquiry.notesInternal;
  if (note === undefined) return null;
  if (isWriting)
    return (
      <InternalNoteForm enquiryId={enquiry.id} note={note} onDone={() => setIsWriting(false)} />
    );
  if (!note && !canWork) return null;
  return (
    <InternalPanel testID="enquiry-internal-note">
      <Text tone={note ? "primary" : "muted"} className="text-md">
        {note ?? "No note yet. What the team should know before it calls the hotel goes here."}
      </Text>
      {canWork ? (
        <Button variant="link" size="sm" onPress={() => setIsWriting(true)}>
          {note ? "Edit the team note" : "Add a team note"}
        </Button>
      ) : null}
    </InternalPanel>
  );
}
