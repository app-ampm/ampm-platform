import type { VendorNotes } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { ratingText } from "./vendors.format";

/**
 * What the team thinks of a vendor, inside an `InternalPanel`: on the vendor's page and on a wedding's.
 *
 *   <VendorNotesFacts notes={notes} />
 */
export function VendorNotesFacts({ notes }: { readonly notes: VendorNotes }) {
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
