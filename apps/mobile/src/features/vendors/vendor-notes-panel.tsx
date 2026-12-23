import { useState } from "react";

import { useVendorNotes } from "@ampm/api-client";
import type { VendorNotes } from "@ampm/core";
import { Button, InternalPanel, Row, Stack, Text } from "@ampm/ui";

import { VendorNotesSheet } from "./vendor-notes-sheet";
import { VendorPart } from "./vendor-part";
import { ratingText } from "./vendors.format";

export interface VendorNotesPanelProps {
  readonly vendorId: string;
  readonly canWrite: boolean;
}

function NotesFacts({ notes }: { readonly notes: VendorNotes }) {
  const { internalRating, internalNotes } = notes;
  return (
    <>
      <Stack>
        <Text variant="label">Our rating</Text>
        <Text weight="bold" className="tabular-nums">
          {internalRating === null ? "Not rated yet" : ratingText(internalRating)}
        </Text>
      </Stack>
      <Stack>
        <Text variant="label">Notes</Text>
        <Text>{internalNotes ?? "Nothing written yet."}</Text>
      </Stack>
    </>
  );
}

/**
 * What the team thinks of a vendor (Admin-Vendor): its rating and the notes, for the Vendor Coordinator and the
 * Super Admin alone.
 *
 *   <VendorNotesPanel vendorId={vendor.id} canWrite={notes.canWrite} />
 */
export function VendorNotesPanel({ vendorId, canWrite }: VendorNotesPanelProps) {
  const [isEditing, setEditing] = useState(false);
  const notes = useVendorNotes(vendorId);
  return (
    <VendorPart title="Our notes" query={notes} testID="vendor-notes">
      {(it) => (
        <InternalPanel testID="vendor-notes">
          <Stack gap={3.5}>
            <NotesFacts notes={it} />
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
    </VendorPart>
  );
}
