import type { VendorContact } from "@ampm/core";
import { Row, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows } from "@/components/fact-rows";

export interface VendorContactFactsProps {
  readonly contact: VendorContact;
  /** The vendor's own name, for a contact with none. */
  readonly name: string;
  /** Shorter labels, in a narrow box at the side. */
  readonly isNarrow?: boolean | undefined;
}

/** Whether nobody has written down who to ring at a vendor. */
export const hasNobodyToRing = ({ contactName, phone, email }: VendorContact): boolean =>
  contactName === null && phone === null && email === null;

/**
 * Who to ring at a vendor and the ways to, on the vendor's page and on a wedding's: the team's alone.
 *
 *   <VendorContactFacts contact={contact} name={vendor.name} />
 */
export function VendorContactFacts({ contact, name, isNarrow }: VendorContactFactsProps) {
  const { contactName, phone, email } = contact;
  if (hasNobodyToRing(contact)) {
    return <Text tone="muted">Nobody to ring is written down yet.</Text>;
  }
  return (
    <>
      <FactRows
        isNarrow={isNarrow}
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
