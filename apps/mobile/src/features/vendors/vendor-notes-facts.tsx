import type { VendorNotes } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";

import { ratingText } from "./vendors.format";

/**
 * What the team thinks of a vendor, inside an `InternalPanel`: on the vendor's page and on a wedding's.
 *
 *   <VendorNotesFacts notes={notes} />
 */
export function VendorNotesFacts({ notes }: { readonly notes: VendorNotes }) {
  const { internalRating, internalNotes } = notes;
  return (
    <FactRows
      isNarrow
      items={[
        {
          key: "rating",
          label: "Our rating",
          value: internalRating === null ? "Not rated yet" : ratingText(internalRating),
        },
        { key: "notes", label: "Notes", value: internalNotes ?? "Nothing written yet." },
      ]}
    />
  );
}
