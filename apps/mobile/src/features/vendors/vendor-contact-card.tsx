import { useState } from "react";

import { useVendorContact } from "@ampm/api-client";
import type { VendorContact, VendorProfile } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { VendorContactSheet } from "./vendor-contact-sheet";
import { VendorPart } from "./vendor-part";

export interface VendorContactCardProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  readonly canWrite: boolean;
}

const isEmpty = ({ contactName, phone, email }: VendorContact): boolean =>
  contactName === null && phone === null && email === null;

function ContactFacts({
  contact,
  name,
}: {
  readonly contact: VendorContact;
  readonly name: string;
}) {
  const { contactName, phone, email } = contact;
  if (isEmpty(contact)) return <Text tone="muted">Nobody to ring is written down yet.</Text>;
  return (
    <>
      <FactRows
        items={[
          { key: "name", label: "Contact", value: contactName },
          { key: "phone", label: "Phone", value: phone, isCopied: true },
          { key: "email", label: "Email", value: email, isCopied: true },
        ]}
      />
      <Row gap={2} wrap className="pt-1.5">
        <ContactButtons
          name={contactName ?? name}
          phone={phone}
          email={email}
          size="sm"
          testID="vendor-contact"
        />
      </Row>
    </>
  );
}

/**
 * Who AMPM rings at a vendor (Admin-Vendor), for the Vendor Coordinator and the Super Admin alone: no wedding's
 * family ever sees it.
 *
 *   <VendorContactCard vendor={vendor} canWrite={contact.canWrite} />
 */
export function VendorContactCard({ vendor, canWrite }: VendorContactCardProps) {
  const [isEditing, setEditing] = useState(false);
  const contact = useVendorContact(vendor.id);
  return (
    <VendorPart title="Contact" query={contact} testID="vendor-contact">
      {(it) => (
        <Panel
          title="Contact"
          trailing={
            canWrite ? (
              <Button
                variant="secondary"
                size="sm"
                accessibilityLabel={isEmpty(it) ? "Add a contact" : "Edit the contact"}
                onPress={() => setEditing(true)}
                testID="vendor-contact-edit"
              >
                {isEmpty(it) ? "Add" : "Edit"}
              </Button>
            ) : undefined
          }
          testID="vendor-contact"
        >
          <ContactFacts contact={it} name={vendor.name} />
          <VendorContactSheet
            vendorId={vendor.id}
            contact={it}
            isOpen={isEditing}
            onClose={() => setEditing(false)}
          />
        </Panel>
      )}
    </VendorPart>
  );
}
