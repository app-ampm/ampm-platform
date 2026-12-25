import { useState } from "react";

import { useVendorContact } from "@ampm/api-client";
import type { VendorProfile } from "@ampm/core";
import { Button } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { hasNobodyToRing, VendorContactFacts } from "./vendor-contact-facts";
import { VendorContactSheet } from "./vendor-contact-sheet";
import { PartGate } from "@/components/part-gate";

export interface VendorContactCardProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  readonly canWrite: boolean;
}

/**
 * Who AMPM rings at a vendor (Admin-Vendor), for the Vendor Coordinator and the Super Admin: the team of a
 * wedding it works on reads it there, and no family ever sees it.
 *
 *   <VendorContactCard vendor={vendor} canWrite={contact.canWrite} />
 */
export function VendorContactCard({ vendor, canWrite }: VendorContactCardProps) {
  const [isEditing, setEditing] = useState(false);
  const contact = useVendorContact(vendor.id);
  return (
    <PartGate title="Contact" query={contact} testID="vendor-contact">
      {(it) => (
        <Panel
          title="Contact"
          trailing={
            canWrite ? (
              <Button
                variant="secondary"
                size="sm"
                accessibilityLabel={hasNobodyToRing(it) ? "Add a contact" : "Edit the contact"}
                onPress={() => setEditing(true)}
                testID="vendor-contact-edit"
              >
                {hasNobodyToRing(it) ? "Add" : "Edit"}
              </Button>
            ) : undefined
          }
          testID="vendor-contact"
        >
          <VendorContactFacts contact={it} name={vendor.name} />
          <VendorContactSheet
            vendorId={vendor.id}
            contact={it}
            isOpen={isEditing}
            onClose={() => setEditing(false)}
          />
        </Panel>
      )}
    </PartGate>
  );
}
