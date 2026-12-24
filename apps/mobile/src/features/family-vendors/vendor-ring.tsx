import type { ClientVendorOption } from "@ampm/core";

import { Panel } from "@/components/panel";
import { VendorContactFacts } from "@/features/vendors/vendor-contact-facts";

/**
 * Whom the family can ring at a vendor it chose: only where AMPM decided so for this wedding, and otherwise nothing
 * at all (Q4, D-335).
 *
 *   <VendorRing option={offer.option} />
 */
export function VendorRing({ option }: { readonly option: ClientVendorOption }) {
  if (!("contact" in option)) return null;
  return (
    <Panel title="Who to ring" testID="vendor-ring">
      <VendorContactFacts contact={option.contact} name={option.vendor.name} />
    </Panel>
  );
}
