import { useAddRequestNote, useRequestNotes } from "@ampm/api-client";

import { TeamNotes } from "@/components/team-notes";

/**
 * What the team says among itself about a request (Admin-Requests, "Only the team sees this"), and the field to
 * add to it. Whoever has the request, and whoever wrote a note before, is told. No family ever reads one.
 *
 *   <RequestNotes requestId={request.id} />
 */
export function RequestNotes({ requestId }: { readonly requestId: string }) {
  const notes = useRequestNotes(requestId);
  const add = useAddRequestNote(requestId);
  return (
    <TeamNotes notes={notes} add={add} keptAs={`team-note-${requestId}`} testID="request-note" />
  );
}
