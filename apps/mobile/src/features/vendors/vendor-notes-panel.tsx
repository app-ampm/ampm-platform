import { useState } from "react";

import { useVendorNotes } from "@ampm/api-client";
import { Button, InternalPanel, Row, Stack } from "@ampm/ui";

import { VendorNotesFacts } from "./vendor-notes-facts";
import { VendorNotesSheet } from "./vendor-notes-sheet";
import { PartGate } from "@/components/part-gate";

export interface VendorNotesPanelProps {
  readonly vendorId: string;
  readonly canWrite: boolean;
}

/**
 * What the team thinks of a vendor (Admin-Vendor): its rating and the notes, for the Vendor Coordinator and the
 * Super Admin; the Project Manager of a wedding it works on reads them there.
 *
 *   <VendorNotesPanel vendorId={vendor.id} canWrite={notes.canWrite} />
 */
export function VendorNotesPanel({ vendorId, canWrite }: VendorNotesPanelProps) {
  const [isEditing, setEditing] = useState(false);
  const notes = useVendorNotes(vendorId);
  return (
    <PartGate title="Our notes" query={notes} testID="vendor-notes">
      {(it) => (
        <InternalPanel testID="vendor-notes">
          <Stack gap={3.5}>
            <VendorNotesFacts notes={it} />
            {canWrite ? (
              <Row>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="edit"
                  onPress={() => setEditing(true)}
                  testID="vendor-notes-edit"
                >
                  Rate or write a note
                </Button>
              </Row>
            ) : null}
          </Stack>
          <VendorNotesSheet
            vendorId={vendorId}
            notes={it}
            isOpen={isEditing}
            onClose={() => setEditing(false)}
          />
        </InternalPanel>
      )}
    </PartGate>
  );
}
