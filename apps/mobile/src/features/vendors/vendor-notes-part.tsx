import { useState } from "react";

import { useVendorNotes } from "@ampm/api-client";
import { Button, Stack } from "@ampm/ui";

import { PartGate } from "@/components/part-gate";

import { VendorNotesFacts } from "./vendor-notes-facts";
import { VendorNotesSheet } from "./vendor-notes-sheet";

export interface VendorNotesPartProps {
  readonly vendorId: string;
  readonly canWrite: boolean;
}

/**
 * What the team thinks of a vendor (AVendorEdit): its rating and the notes, for the Vendor Coordinator and the Super
 * Admin; the Project Manager of a wedding it works on reads them there.
 *
 *   <VendorNotesPart vendorId={vendor.id} canWrite={notes.canWrite} />
 */
export function VendorNotesPart({ vendorId, canWrite }: VendorNotesPartProps) {
  const [isEditing, setEditing] = useState(false);
  const notes = useVendorNotes(vendorId);
  return (
    <PartGate title="Our notes" query={notes} isPlain testID="vendor-notes">
      {(it) => (
        <Stack gap={2.5} testID="vendor-notes">
          <VendorNotesFacts notes={it} />
          {canWrite ? (
            <Button
              variant="link"
              size="sm"
              className="self-start"
              onPress={() => setEditing(true)}
              testID="vendor-notes-edit"
            >
              Rate them or write a note
            </Button>
          ) : null}
          <VendorNotesSheet
            vendorId={vendorId}
            notes={it}
            isOpen={isEditing}
            onClose={() => setEditing(false)}
          />
        </Stack>
      )}
    </PartGate>
  );
}
