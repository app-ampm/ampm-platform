import { useState } from "react";

import { useUpdateStaffEnquiry } from "@ampm/api-client";
import { InternalPanel, useToast } from "@ampm/ui";

import { errorMessage } from "./consultancy-admin.form";
import { FormCard, FormInput } from "./consultancy-admin.form-widgets";

/** The longest internal note the API keeps (hotelEnquiryStaffUpdateRequest). */
const NOTE_MAX = 4000;

function useNoteForm(enquiryId: string, note: string | null, onDone: () => void) {
  const toast = useToast();
  const update = useUpdateStaffEnquiry(enquiryId);
  const [text, setText] = useState(note ?? "");
  const next = text.trim() === "" ? null : text.trim();
  const save = (): void => {
    if (update.isPending) return;
    const title = next === null ? "Team note removed" : "Team note saved";
    update.mutate(
      { notesInternal: next },
      {
        onSuccess: () => {
          toast.show({ title, tone: "success" });
          onDone();
        },
        onError: (error) =>
          toast.show({ title: errorMessage(error, "Could not save the note"), tone: "danger" }),
      },
    );
  };
  return { text, setText, next, save, pending: update.isPending };
}

/**
 * The enquiry's one standing note for the team (RESTRICTED-NOTES), written or changed here; an empty box
 * removes it. Shown only to a reader the server sends the note to.
 *
 *   <InternalNoteForm enquiryId={enquiry.id} note={enquiry.notesInternal} onDone={close} />
 */
export function InternalNoteForm({
  enquiryId,
  note,
  onDone,
}: {
  readonly enquiryId: string;
  readonly note: string | null;
  readonly onDone: () => void;
}) {
  const form = useNoteForm(enquiryId, note, onDone);
  return (
    <FormCard
      title="The team’s note"
      submitLabel={form.next === null && note !== null ? "Remove note" : "Save note"}
      ready={form.next !== note}
      pending={form.pending}
      onSubmit={form.save}
      onCancel={onDone}
      testID="internal-note-form"
    >
      <InternalPanel>
        <FormInput
          label="Note for the team"
          multiline
          maxLength={NOTE_MAX}
          testID="internal-note-text"
          value={form.text}
          onChangeText={form.setText}
          helpText="One note, beside what the client wrote"
        />
      </InternalPanel>
    </FormCard>
  );
}
