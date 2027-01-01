import { useState } from "react";

import { useVendorContact } from "@ampm/api-client";
import type { VendorProfile } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { PartGate } from "@/components/part-gate";

import { hasNobodyToRing, VendorContactFacts } from "./vendor-contact-facts";
import { VendorContactSheet } from "./vendor-contact-sheet";

export interface VendorContactPartProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  readonly canWrite: boolean;
}

/**
 * Who AMPM rings at a vendor (AVendorEdit), for the Vendor Coordinator and the Super Admin: the team of a wedding it
 * works on reads it there, and no family sees it before AMPM shows it on their wedding.
 *
 *   <VendorContactPart vendor={vendor} canWrite={contact.canWrite} />
 */
export function VendorContactPart({ vendor, canWrite }: VendorContactPartProps) {
  const [isEditing, setEditing] = useState(false);
  const contact = useVendorContact(vendor.id);
  return (
    <PartGate title="Contact" query={contact} isPlain testID="vendor-contact">
      {(it) => (
        <Stack gap={2.5} testID="vendor-contact">
          <VendorContactFacts contact={it} name={vendor.name} isNarrow />
          {canWrite ? (
            <Button
              variant="link"
              size="sm"
              className="self-start"
              accessibilityLabel={hasNobodyToRing(it) ? "Add a contact" : "Edit the contact"}
              onPress={() => setEditing(true)}
              testID="vendor-contact-edit"
            >
              {hasNobodyToRing(it) ? "Add a contact" : "Edit the contact"}
            </Button>
          ) : null}
          <VendorContactSheet
            vendorId={vendor.id}
            contact={it}
            isOpen={isEditing}
            onClose={() => setEditing(false)}
          />
        </Stack>
      )}
    </PartGate>
  );
}
