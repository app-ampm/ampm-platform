import { Button, InternalPanel, Text } from "@ampm/ui";

export interface AccountNotesProps {
  /** What the team wrote about the client (RESTRICTED-NOTES): never on a client's own page. */
  readonly notes: string | null;
  /** Opens the client's details, where the notes are written; undefined for a reader who may not. */
  readonly onEdit: (() => void) | undefined;
}

/**
 * What the team keeps to itself about a client (AClient's "Only the team sees this"), with the way to write it for
 * whoever may. Nothing for a reader of a client nobody has written about.
 *
 *   <AccountNotes notes={account.internalNotes} onEdit={editDetails} />
 */
export function AccountNotes({ notes, onEdit }: AccountNotesProps) {
  if (!notes && !onEdit) return null;
  return (
    <InternalPanel testID="account-notes">
      {notes ? <Text className="text-md">{notes}</Text> : null}
      {onEdit ? (
        <Button
          variant="link"
          size="sm"
          onPress={onEdit}
          className="self-start"
          testID="account-notes-edit"
        >
          {notes ? "Change the note" : "Add a note"}
        </Button>
      ) : null}
    </InternalPanel>
  );
}
