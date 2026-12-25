import {
  useAttachVendorBankDetails,
  useVendorBankDetails,
  useVendorBankDetailsLink,
} from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, type VendorProfile } from "@ampm/core";

import { PaperPanel } from "@/features/weddings/paper-panel";
import { useAttachPaper } from "@/features/weddings/use-attach-paper";

import { PartGate } from "@/components/part-gate";

export interface VendorBankPanelProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  readonly canAttach: boolean;
}

/**
 * The paper that says where a vendor is paid (D-328), for Finance, who attach it, and the Super Admin: a cancelled
 * cheque or the bank's letter. No account number is ever typed into AMPM.
 *
 *   <VendorBankPanel vendor={vendor} canAttach={bank.canWrite} />
 */
export function VendorBankPanel({ vendor, canAttach }: VendorBankPanelProps) {
  const details = useVendorBankDetails(vendor.id);
  const link = useVendorBankDetailsLink(vendor.id);
  const attach = useAttachPaper({
    attach: useAttachVendorBankDetails(vendor.id),
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the bank details",
    said: "The bank details are attached",
  });
  return (
    <PartGate title="Where we pay them" query={details} testID="vendor-bank">
      {({ paper }) => (
        <PaperPanel
          title="Where we pay them"
          paper={paper}
          name={`${vendor.name}’s bank details`}
          link={link}
          attach={canAttach ? attach : undefined}
          testID="vendor-bank"
        />
      )}
    </PartGate>
  );
}
