import { useState } from "react";

import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Columns, InternalPanel, Stack, Text } from "@ampm/ui";

import { EnquiryActions } from "./enquiry-actions";
import { EnquiryQuestion } from "./enquiry-question";
import { InternalNoteForm } from "./internal-note-form";
import { ProposalsSection } from "./proposals-section";
import { useCanWorkEnquiry } from "./use-can-work-enquiry";
import { useEnquiryClient } from "./use-enquiry-client";

/**
 * The enquiry itself (Admin-Enquiries, Team-Enquiry): what the client asked beside the team's note, the
 * proposal, and what to do with it. The note is there only for a reader the server sends it to, and its
 * button needs that too: without the grant `notesInternal` is absent, and saving blind could wipe a note.
 */
export function EnquiryAnswer({ enquiry }: { readonly enquiry: HotelEnquiryStaffDetailView }) {
  const [isWriting, setIsWriting] = useState(false);
  const { callName } = useEnquiryClient(enquiry);
  const canWork = useCanWorkEnquiry(enquiry);
  const note = enquiry.notesInternal;
  const canNote = canWork && note !== undefined;
  return (
    <Stack gap={4}>
      <Columns at="md" gap={3.5}>
        <EnquiryQuestion enquiry={enquiry} from={callName} />
        {note && !isWriting ? <TeamNote note={note} /> : null}
      </Columns>
      {isWriting && note !== undefined ? (
        <InternalNoteForm enquiryId={enquiry.id} note={note} onDone={() => setIsWriting(false)} />
      ) : null}
      <ProposalsSection enquiryId={enquiry.id} callName={callName} />
      <EnquiryActions
        enquiry={enquiry}
        callName={callName}
        onNote={canNote && !isWriting ? () => setIsWriting(true) : undefined}
      />
    </Stack>
  );
}

/** The team's one standing note: never the client's. */
function TeamNote({ note }: { readonly note: string }) {
  return (
    <InternalPanel className="grow" testID="enquiry-internal-note">
      <Text>{note}</Text>
    </InternalPanel>
  );
}
